// 共有用の短い文章を作るファイル。
// 画面に表示している値だけを使い、座標や APIキーは含めない。

import { formatLocalDateTime } from "./forecast";
import type { ForecastSlot } from "./types";

export type ShareEntry = { label: string | null; slot: ForecastSlot };

const fmt = (v: number | null, unit: string, digits = 0) => (v === null ? "データなし" : `${v.toFixed(digits)}${unit}`);

export function buildShareText(params: {
  placeName: string;
  activityLabel: string | null;
  entries: ShareEntry[];
  tz: number;
  fetchedAt: number;
}): string {
  const { placeName, activityLabel, entries, tz, fetchedAt } = params;
  const lines = [`【そら予定】${placeName}の予報${activityLabel ? `（${activityLabel}）` : ""}`];
  for (const { label, slot } of entries) {
    lines.push(
      `${label ? `${label}：` : ""}${formatLocalDateTime(slot.dt, tz)}の予報　${slot.condition.description ?? "天気データなし"}／気温 ${fmt(
        slot.temp,
        "℃",
      )}／降水確率 ${fmt(slot.popPercent, "%")}`,
    );
  }
  lines.push("※予報は変わることがあります。出かける前に最新の情報も確認してください。");
  lines.push(`データ取得：${formatLocalDateTime(fetchedAt, tz)}（現地時刻）／Weather data © OpenWeather`);
  return lines.join("\n");
}
