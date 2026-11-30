// OpenWeatherMap へ問い合わせる処理（サーバー側専用）。
// APIキーはこのファイルの中だけで読み込み、ブラウザへ返すデータやログには含めない。
// ※ このファイルは src/app/api/ の Route Handler からだけ読み込むこと。

import { normalizeCurrent, normalizeForecast } from "@/lib/forecast";
import type { ApiErrorCode, GeocodeCandidate, WeatherResponse } from "@/lib/types";
import { TtlCache } from "./cache";

const BASE = "https://api.openweathermap.org";
const TIMEOUT_MS = 8000;

/** アプリ内で扱うエラー。code だけを画面へ返し、URL やキーは持たせない */
export class WeatherApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    public readonly status: number,
  ) {
    super(code);
    this.name = "WeatherApiError";
  }
}

/** 環境変数から APIキーを読む。未設定なら null */
export function readApiKey(): string | null {
  const key = process.env.OPENWEATHER_API_KEY?.trim();
  return key ? key : null;
}

/** OpenWeatherMap の HTTP ステータスを、アプリのエラーに置き換える */
export function mapUpstreamStatus(status: number): WeatherApiError {
  if (status === 401 || status === 403) return new WeatherApiError("INVALID_KEY", 502);
  if (status === 429) return new WeatherApiError("RATE_LIMIT", 429);
  if (status === 404) return new WeatherApiError("NOT_FOUND", 404);
  if (status === 400) return new WeatherApiError("BAD_REQUEST", 400);
  return new WeatherApiError("UPSTREAM", 502);
}

type FetchLike = typeof fetch;

/**
 * OpenWeatherMap に GET で問い合わせて JSON を返す。
 * 失敗時は WeatherApiError を投げる。ログには「どのAPIで・何番のエラーか」だけを出す。
 */
async function requestJson(
  path: string,
  params: Record<string, string>,
  fetchImpl: FetchLike = fetch,
): Promise<unknown> {
  const key = readApiKey();
  if (!key) throw new WeatherApiError("MISSING_KEY", 503);

  const url = new URL(path, BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("appid", key);

  let res: Response;
  try {
    res = await fetchImpl(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    // ここで url やエラー本文を出すとキーが漏れる可能性があるため、パスだけを記録する
    console.warn(`[openweather] network error: ${path}`);
    throw new WeatherApiError("NETWORK", 504);
  }

  if (!res.ok) {
    console.warn(`[openweather] HTTP ${res.status}: ${path}`);
    throw mapUpstreamStatus(res.status);
  }

  try {
    return await res.json();
  } catch {
    console.warn(`[openweather] invalid JSON: ${path}`);
    throw new WeatherApiError("INVALID_DATA", 502);
  }
}

// ---------- キャッシュ（無料枠を節約するため） ----------
// 同じ地点・同じ検索語への問い合わせは、一定時間サーバー内の記憶を使う。
// サーバーの再起動や、Vercel で別のサーバーが応答した場合は記憶が消える（その場合は再取得するだけ）。
const weatherCache = new TtlCache<WeatherResponse>(10 * 60 * 1000, 300);
const geocodeCache = new TtlCache<GeocodeCandidate[]>(24 * 60 * 60 * 1000, 300);

// ---------- 天気（現在＋予報） ----------

export async function getWeather(lat: number, lon: number, fetchImpl: FetchLike = fetch): Promise<WeatherResponse> {
  const cacheKey = `${lat},${lon}`;
  const cached = weatherCache.get(cacheKey);
  if (cached) return cached;

  const params = { lat: String(lat), lon: String(lon), units: "metric", lang: "ja" };
  const [currentResult, forecastResult] = await Promise.allSettled([
    requestJson("/data/2.5/weather", params, fetchImpl),
    requestJson("/data/2.5/forecast", params, fetchImpl),
  ]);

  const current = currentResult.status === "fulfilled" ? normalizeCurrent(currentResult.value) : null;
  const forecast = forecastResult.status === "fulfilled" ? normalizeForecast(forecastResult.value) : null;

  // 両方とも取れなかった場合はエラーにする（キー未設定・無効などは両方同じ理由で失敗する）
  if (!current && !forecast) {
    const reason = [currentResult, forecastResult].find((r) => r.status === "rejected");
    if (reason && reason.status === "rejected" && reason.reason instanceof WeatherApiError) throw reason.reason;
    throw new WeatherApiError("INVALID_DATA", 502);
  }

  const warnings: ApiErrorCode[] = [];
  if (!current) warnings.push(errorCodeOf(currentResult));
  if (!forecast || forecast.slots.length === 0) warnings.push(errorCodeOf(forecastResult));

  const result: WeatherResponse = {
    current: current?.current ?? null,
    forecast: forecast && forecast.slots.length > 0 ? forecast : null,
    timezoneOffset: forecast?.timezoneOffset ?? current?.timezoneOffset ?? 0,
    fetchedAt: Math.floor(Date.now() / 1000),
    warnings,
  };
  // 一部が欠けた結果は短い時間で取り直せるよう、完全な結果だけを記憶する
  if (warnings.length === 0) weatherCache.set(cacheKey, result);
  return result;
}

function errorCodeOf(result: PromiseSettledResult<unknown>): ApiErrorCode {
  if (result.status === "rejected" && result.reason instanceof WeatherApiError) return result.reason.code;
  return "INVALID_DATA";
}

// ---------- 都市検索（Geocoding API） ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const COUNTRY_NAMES = new Intl.DisplayNames(["ja"], { type: "region" });

function countryLabel(code: string | null): string | null {
  if (!code) return null;
  try {
    return COUNTRY_NAMES.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Geocoding API の返り値を候補の一覧に整える。読めない行は捨てる */
export function normalizeGeocode(raw: unknown): GeocodeCandidate[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const list: GeocodeCandidate[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const lat = typeof item.lat === "number" && Number.isFinite(item.lat) ? item.lat : null;
    const lon = typeof item.lon === "number" && Number.isFinite(item.lon) ? item.lon : null;
    const baseName = typeof item.name === "string" && item.name.trim() ? item.name : null;
    if (lat === null || lon === null || !baseName) continue;

    const localNames = isRecord(item.local_names) ? item.local_names : {};
    const ja = typeof localNames.ja === "string" && localNames.ja.trim() ? localNames.ja : null;
    const state = typeof item.state === "string" && item.state.trim() ? item.state : null;
    const country = typeof item.country === "string" && item.country.trim() ? item.country : null;

    // 同じ場所が重複して返ることがあるため、名前と座標で重複を除く
    const id = `${ja ?? baseName}|${lat.toFixed(2)}|${lon.toFixed(2)}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const name = ja ?? baseName;
    const detailParts = [ja && ja !== baseName ? baseName : null, state, countryLabel(country)].filter(Boolean);
    list.push({ name, detail: detailParts.join("・"), lat, lon, country, state });
  }
  return list;
}

export async function searchCities(query: string, fetchImpl: FetchLike = fetch): Promise<GeocodeCandidate[]> {
  const cacheKey = `q:${query.toLowerCase()}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;
  const raw = await requestJson("/geo/1.0/direct", { q: query, limit: "5" }, fetchImpl);
  const list = normalizeGeocode(raw);
  geocodeCache.set(cacheKey, list);
  return list;
}

export async function reverseGeocode(lat: number, lon: number, fetchImpl: FetchLike = fetch): Promise<GeocodeCandidate[]> {
  const cacheKey = `r:${lat},${lon}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;
  const raw = await requestJson("/geo/1.0/reverse", { lat: String(lat), lon: String(lon), limit: "1" }, fetchImpl);
  const list = normalizeGeocode(raw);
  geocodeCache.set(cacheKey, list);
  return list;
}

/** テスト用：キャッシュを空にする */
export function clearCachesForTest(): void {
  weatherCache.clear();
  geocodeCache.clear();
}
