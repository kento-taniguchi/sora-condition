// 予報データの変換と、日付ごとのグループ化を行う関数をまとめたファイル。
// 画面にもサーバーにも依存しない「純粋な関数」なので、自動テストで確かめやすい。

import type { CurrentWeather, Forecast, ForecastSlot, WeatherCondition } from "./types";

/** 1日あたりの予報の件数（24時間 ÷ 3時間） */
export const SLOTS_PER_FULL_DAY = 8;

/** 3時間ごとの予報を、地点の現地日付でまとめたもの */
export type DayForecast = {
  /** 地点の現地日付（YYYY-MM-DD） */
  dateKey: string;
  slots: ForecastSlot[];
  /** 8件そろっていない日（一部の時間帯だけの日）なら true */
  isPartial: boolean;
  /** 3時間ごとの予報値から求めた参考の最高・最低気温 */
  maxTemp: number | null;
  minTemp: number | null;
  /** 3時間ごとの降水確率の中で最も高い値（参考） */
  maxPopPercent: number | null;
};

// ---------- 値を安全に取り出す小さな関数 ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 有限の数値ならその値、それ以外は null */
export function toNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toStringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * 降水確率を 0〜1 から 0〜100（％）に変換する。
 * 範囲外の値は 0〜100 に収め、数値でない場合は null（＝データなし）を返す。
 */
export function popToPercent(pop: unknown): number | null {
  const value = toNumberOrNull(pop);
  if (value === null) return null;
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 100);
}

function parseCondition(weather: unknown): WeatherCondition {
  const first = Array.isArray(weather) && isRecord(weather[0]) ? weather[0] : {};
  return {
    id: toNumberOrNull(first.id),
    main: toStringOrNull(first.main),
    description: toStringOrNull(first.description),
  };
}

// ---------- OpenWeatherMap の生データを整える ----------

/**
 * 5 Day / 3 Hour Forecast API の返り値を、アプリで使う形に整える。
 * 想定と違う形のデータでもアプリが壊れないよう、読めない項目は null にする。
 * 予報の時刻（dt）が読めない行は捨てる。
 */
export function normalizeForecast(raw: unknown): Forecast | null {
  if (!isRecord(raw) || !Array.isArray(raw.list)) return null;
  const city = isRecord(raw.city) ? raw.city : {};
  const timezoneOffset = toNumberOrNull(city.timezone) ?? 0;

  const slots: ForecastSlot[] = [];
  for (const item of raw.list) {
    if (!isRecord(item)) continue;
    const dt = toNumberOrNull(item.dt);
    if (dt === null) continue;
    const main = isRecord(item.main) ? item.main : {};
    const wind = isRecord(item.wind) ? item.wind : {};
    const rain = isRecord(item.rain) ? item.rain : {};
    const snow = isRecord(item.snow) ? item.snow : {};
    slots.push({
      dt,
      temp: toNumberOrNull(main.temp),
      humidity: toNumberOrNull(main.humidity),
      popPercent: popToPercent(item.pop),
      rainMm: toNumberOrNull(rain["3h"]),
      snowMm: toNumberOrNull(snow["3h"]),
      windSpeed: toNumberOrNull(wind.speed),
      windDeg: toNumberOrNull(wind.deg),
      condition: parseCondition(item.weather),
    });
  }
  slots.sort((a, b) => a.dt - b.dt);
  return { timezoneOffset, slots };
}

/** Current Weather Data API の返り値を、アプリで使う形に整える */
export function normalizeCurrent(raw: unknown): { current: CurrentWeather; timezoneOffset: number | null } | null {
  if (!isRecord(raw)) return null;
  const main = isRecord(raw.main) ? raw.main : {};
  const wind = isRecord(raw.wind) ? raw.wind : {};
  return {
    timezoneOffset: toNumberOrNull(raw.timezone),
    current: {
      observedAt: toNumberOrNull(raw.dt),
      temp: toNumberOrNull(main.temp),
      humidity: toNumberOrNull(main.humidity),
      windSpeed: toNumberOrNull(wind.speed),
      windDeg: toNumberOrNull(wind.deg),
      condition: parseCondition(raw.weather),
      stationName: toStringOrNull(raw.name),
    },
  };
}

// ---------- 現地時刻の計算 ----------

/**
 * UNIX秒と地点の時差（秒）から、「地点の現地時刻」を表す Date を作る。
 * 注意：返り値は getUTC〜 系のメソッドで読むこと（端末のタイムゾーンの影響を受けないため）。
 */
function toLocalClock(unixSeconds: number, timezoneOffset: number): Date {
  return new Date((unixSeconds + timezoneOffset) * 1000);
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 地点の現地日付を YYYY-MM-DD 形式で返す */
export function toLocalDateKey(unixSeconds: number, timezoneOffset: number): string {
  const d = toLocalClock(unixSeconds, timezoneOffset);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** 地点の現地時刻を HH:mm 形式で返す */
export function formatLocalTime(unixSeconds: number, timezoneOffset: number): string {
  const d = toLocalClock(unixSeconds, timezoneOffset);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

/** YYYY-MM-DD を「12月1日（月）」の形にする */
export function formatDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}月${d}日（${weekday}）`;
}

/** 地点の現地日時を「12月1日（月）15:00」の形にする */
export function formatLocalDateTime(unixSeconds: number, timezoneOffset: number): string {
  return `${formatDateKey(toLocalDateKey(unixSeconds, timezoneOffset))} ${formatLocalTime(unixSeconds, timezoneOffset)}`;
}

/** 時差（秒）を「UTC+9」のような表記にする */
export function formatUtcOffset(timezoneOffset: number): string {
  const sign = timezoneOffset < 0 ? "-" : "+";
  const abs = Math.abs(timezoneOffset);
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  return `UTC${sign}${hours}${minutes ? `:${pad2(minutes)}` : ""}`;
}

/** 端末の時差（秒）。例：日本の端末なら 32400 */
export function deviceUtcOffsetSeconds(now: Date = new Date()): number {
  return -now.getTimezoneOffset() * 60;
}

/** 予報の間隔（秒）。5 Day / 3 Hour Forecast API は3時間ごと */
export const SLOT_SECONDS = 3 * 3600;

/** 地点の現地時刻で「何時か」を小数で返す（例：15:30 → 15.5） */
export function localHourOf(unixSeconds: number, timezoneOffset: number): number {
  const d = toLocalClock(unixSeconds, timezoneOffset);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/**
 * 選べる予報だけを残す。
 * 予報時刻から3時間（次の予報時刻）が過ぎたものは「過去の予報」として外す。
 */
export function selectableSlots(slots: ForecastSlot[], nowSeconds: number): ForecastSlot[] {
  return slots.filter((s) => s.dt + SLOT_SECONDS > nowSeconds);
}

// ---------- 日付ごとのグループ化 ----------

/**
 * 3時間ごとの予報を、地点の現地日付ごとにまとめる。
 * 端末の日付ではなく「地点の日付」で分けるので、海外の都市でも日付がずれない。
 */
export function groupForecastByLocalDate(forecast: Forecast): DayForecast[] {
  const map = new Map<string, ForecastSlot[]>();
  for (const slot of forecast.slots) {
    const key = toLocalDateKey(slot.dt, forecast.timezoneOffset);
    const list = map.get(key);
    if (list) list.push(slot);
    else map.set(key, [slot]);
  }

  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([dateKey, slots]) => {
      const temps = slots.map((s) => s.temp).filter((t): t is number => t !== null);
      const pops = slots.map((s) => s.popPercent).filter((p): p is number => p !== null);
      return {
        dateKey,
        slots,
        isPartial: slots.length < SLOTS_PER_FULL_DAY,
        maxTemp: temps.length ? Math.max(...temps) : null,
        minTemp: temps.length ? Math.min(...temps) : null,
        maxPopPercent: pops.length ? Math.max(...pops) : null,
      };
    });
}

// ---------- 表示用の小さな関数 ----------

const DIRECTIONS = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"] as const;

/** 風向き（度）を「北東」などの8方位にする。風が吹いてくる方向を表す */
export function windDirectionLabel(deg: number | null): string | null {
  if (deg === null || !Number.isFinite(deg)) return null;
  const normalized = ((deg % 360) + 360) % 360;
  return DIRECTIONS[Math.round(normalized / 45) % 8];
}

/** 数値を表示用の文字にする。null の場合は「データなし」 */
export function formatValue(value: number | null, unit: string, digits = 0): string {
  if (value === null) return "データなし";
  return `${value.toFixed(digits)}${unit}`;
}

/** 天気の大分類から、飾り用の絵文字を返す（文字の説明と必ず一緒に表示する） */
export function weatherEmoji(condition: WeatherCondition): string {
  const id = condition.id;
  if (id === null) return "❔";
  if (id >= 200 && id < 300) return "⛈️";
  if (id >= 300 && id < 600) return "🌧️";
  if (id >= 600 && id < 700) return "❄️";
  if (id >= 700 && id < 800) return "🌫️";
  if (id === 800) return "☀️";
  if (id === 801 || id === 802) return "⛅";
  if (id > 802) return "☁️";
  return "❔";
}
