// 2つの予報時刻を比べて、数値と短い文章にするファイル。
// 「どちらがおすすめ」「安全」とは言わず、値の違いだけを伝える。

import { formatDateKey, formatLocalTime, toLocalDateKey } from "./forecast";
import type { ForecastSlot } from "./types";

/** この差より小さい場合は「大きな差はありません」と表示する */
export const COMPARE_THRESHOLDS = {
  /** 降水確率（ポイント） */
  pop: 10,
  /** 気温（℃） */
  temp: 2,
  /** 風速（m/s） */
  wind: 2,
} as const;

export type CompareRow = {
  key: "weather" | "temp" | "pop" | "wind";
  label: string;
  a: string;
  b: string;
  sentence: string;
};

export type CompareResult = { sameSlot: boolean; rows: CompareRow[] };

/**
 * 比較に使う時刻の名前。同じ日なら「15時」、別の日なら「12月2日（水）15時」。
 * 地点の現地時刻で作る。
 */
export function slotName(slot: ForecastSlot, other: ForecastSlot, tz: number): string {
  const time = formatLocalTime(slot.dt, tz).replace(/:00$/, "時");
  const sameDay = toLocalDateKey(slot.dt, tz) === toLocalDateKey(other.dt, tz);
  return sameDay ? time : `${formatDateKey(toLocalDateKey(slot.dt, tz))}${time}`;
}

function compareNumber(
  key: "temp" | "pop" | "wind",
  label: string,
  a: number | null,
  b: number | null,
  nameA: string,
  nameB: string,
): CompareRow {
  const unit = key === "temp" ? "℃" : key === "pop" ? "%" : "m/s";
  const digits = key === "pop" ? 0 : 1;
  const fmt = (v: number | null) => (v === null ? "データなし" : `${v.toFixed(digits)}${unit}`);
  const row = { key, label, a: fmt(a), b: fmt(b) };

  if (a === null || b === null) {
    return { ...row, sentence: `${label}は、どちらかの予報データがないため比べられません。` };
  }
  const diff = b - a;
  if (diff === 0) return { ...row, sentence: `${label}は同じ予報です。` };
  if (Math.abs(diff) < COMPARE_THRESHOLDS[key]) {
    return { ...row, sentence: `${label}に大きな差はありません。` };
  }
  const [higher, lower] = diff > 0 ? [nameB, nameA] : [nameA, nameB];
  const word = key === "temp" ? "気温が高い" : key === "pop" ? "降水確率が高い" : "風が強い";
  return { ...row, sentence: `${higher}の予報のほうが、${lower}より${word}です。` };
}

export function compareSlots(a: ForecastSlot, b: ForecastSlot, nameA: string, nameB: string): CompareResult {
  const sameSlot = a.dt === b.dt;
  const da = a.condition.description;
  const db = b.condition.description;
  const weather: CompareRow = {
    key: "weather",
    label: "天気",
    a: da ?? "データなし",
    b: db ?? "データなし",
    sentence:
      da === null || db === null
        ? "天気は、どちらかの予報データがないため比べられません。"
        : da === db
          ? `天気はどちらも「${da}」の予報です。`
          : `${nameA}は「${da}」、${nameB}は「${db}」の予報です。`,
  };
  return {
    sameSlot,
    rows: [
      weather,
      compareNumber("temp", "気温", a.temp, b.temp, nameA, nameB),
      compareNumber("pop", "降水確率", a.popPercent, b.popPercent, nameA, nameB),
      compareNumber("wind", "風速", a.windSpeed, b.windSpeed, nameA, nameB),
    ],
  };
}
