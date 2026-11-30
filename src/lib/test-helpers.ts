// テスト用の小さな道具（アプリ本体からは使わない）。

import type { ForecastSlot } from "./types";

export const JST = 9 * 3600;

/** 日本時間の「2026年12月{day}日 {hour}時」を UNIX秒にする */
export function jst(day: number, hour: number): number {
  return Date.UTC(2026, 11, day, hour - 9, 0, 0) / 1000;
}

/** 予報1件を作る。指定しない値は「穏やかな晴れ」 */
export function makeSlot(dt: number, extra: Partial<ForecastSlot> = {}): ForecastSlot {
  return {
    dt,
    temp: 15,
    humidity: 60,
    popPercent: 0,
    rainMm: null,
    snowMm: null,
    windSpeed: 2,
    windDeg: 90,
    condition: { id: 800, main: "Clear", description: "晴天" },
    ...extra,
  };
}

export const RAIN = { id: 500, main: "Rain", description: "小雨" };
export const THUNDER = { id: 211, main: "Thunderstorm", description: "雷雨" };
export const SNOW = { id: 600, main: "Snow", description: "小雪" };
export const NO_CONDITION = { id: null, main: null, description: null };
