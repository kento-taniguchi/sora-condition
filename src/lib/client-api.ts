// 画面（ブラウザ）から自分のサーバーの /api/... を呼び出す処理。
// OpenWeatherMap には直接つながず、APIキーもここでは一切扱わない。
// 同じ問い合わせは一定時間ブラウザ内で記憶し、無料枠を無駄に使わないようにする。

import type { ClientErrorCode } from "./messages";
import type { ApiErrorCode, GeocodeCandidate, WeatherResponse } from "./types";

export class ClientApiError extends Error {
  constructor(public readonly code: ClientErrorCode) {
    super(code);
    this.name = "ClientApiError";
  }
}

const KNOWN_CODES: ApiErrorCode[] = [
  "MISSING_KEY",
  "INVALID_KEY",
  "RATE_LIMIT",
  "NOT_FOUND",
  "BAD_REQUEST",
  "UPSTREAM",
  "NETWORK",
  "INVALID_DATA",
];

const WEATHER_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TTL_MS = 60 * 60 * 1000;

type Entry = { expiresAt: number; promise: Promise<unknown> };
const memory = new Map<string, Entry>();

async function getJson<T>(path: string, ttlMs: number, force: boolean): Promise<T> {
  const now = Date.now();
  const hit = memory.get(path);
  // 同じ問い合わせが進行中・記憶中なら、それを使う（ボタンの連打などで何度も送らない）
  if (hit && !force && hit.expiresAt > now) return hit.promise as Promise<T>;

  const promise = (async () => {
    let res: Response;
    try {
      res = await fetch(path, { headers: { Accept: "application/json" } });
    } catch {
      throw new ClientApiError("OFFLINE");
    }
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      throw new ClientApiError(res.ok ? "INVALID_DATA" : "UPSTREAM");
    }
    if (!res.ok) {
      const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
      throw new ClientApiError(KNOWN_CODES.includes(code as ApiErrorCode) ? (code as ApiErrorCode) : "UPSTREAM");
    }
    return body as T;
  })();

  memory.set(path, { expiresAt: now + ttlMs, promise });
  // 失敗した結果は記憶しない（再試行できるように）
  promise.catch(() => {
    if (memory.get(path)?.promise === promise) memory.delete(path);
  });
  return promise;
}

export function fetchWeather(lat: number, lon: number, force = false): Promise<WeatherResponse> {
  const q = new URLSearchParams({ lat: lat.toFixed(3), lon: lon.toFixed(3) });
  return getJson<WeatherResponse>(`/api/weather?${q}`, WEATHER_TTL_MS, force);
}

export async function searchCities(query: string): Promise<GeocodeCandidate[]> {
  const q = new URLSearchParams({ q: query });
  const data = await getJson<{ candidates?: GeocodeCandidate[] }>(`/api/geocode?${q}`, GEOCODE_TTL_MS, false);
  return Array.isArray(data.candidates) ? data.candidates : [];
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeocodeCandidate | null> {
  const q = new URLSearchParams({ lat: lat.toFixed(3), lon: lon.toFixed(3) });
  const data = await getJson<{ candidates?: GeocodeCandidate[] }>(`/api/geocode?${q}`, GEOCODE_TTL_MS, false);
  return Array.isArray(data.candidates) && data.candidates[0] ? data.candidates[0] : null;
}
