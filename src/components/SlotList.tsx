// 選んだ日の3時間ごとの予報一覧（詳しく見たい人向け）。
// グラフが見られない場合も、同じ情報をここで確認できる。

import { formatLocalTime, formatValue, SLOT_SECONDS, weatherEmoji, windDirectionLabel } from "@/lib/forecast";
import type { ForecastSlot } from "@/lib/types";

type Props = {
  slots: ForecastSlot[];
  timezoneOffset: number;
  /** 予定で選んでいる時刻（強調表示する） */
  highlightDts: number[];
};

export function SlotList({ slots, timezoneOffset, highlightDts }: Props) {
  return (
    <ul className="space-y-2">
      {slots.map((slot) => {
        const highlighted = highlightDts.includes(slot.dt);
        const time = formatLocalTime(slot.dt, timezoneOffset);
        const dir = windDirectionLabel(slot.windDeg);
        const hasPrecip = slot.rainMm !== null || slot.snowMm !== null;
        return (
          <li
            key={slot.dt}
            className={`rounded-2xl border p-3 ${highlighted ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white"}`}
          >
            <div className="flex items-center gap-3">
              <p className="w-14 shrink-0 text-lg font-bold tabular-nums">
                {time}
                {highlighted ? <span className="block text-[11px] font-medium text-brand-700">予定の時刻</span> : null}
              </p>
              <span aria-hidden="true" className="text-2xl">
                {weatherEmoji(slot.condition)}
              </span>
              <p className="min-w-0 flex-1 text-sm font-medium">{slot.condition.description ?? "天気：データなし"}</p>
              <p className="text-xl font-bold tabular-nums">
                {slot.temp !== null ? slot.temp.toFixed(1) : "--"}
                <span className="text-sm font-medium">℃</span>
              </p>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-xs text-muted">降水確率</dt>
                <dd className="font-bold tabular-nums text-brand-800">{formatValue(slot.popPercent, "%")}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">湿度</dt>
                <dd className="font-bold tabular-nums">{formatValue(slot.humidity, "%")}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">風速{dir ? `（${dir}）` : ""}</dt>
                <dd className="font-bold tabular-nums">{formatValue(slot.windSpeed, "m/s", 1)}</dd>
              </div>
            </dl>
            {hasPrecip ? (
              <p className="mt-1 text-xs text-muted">
                {formatLocalTime(slot.dt - SLOT_SECONDS, timezoneOffset)}〜{time}の
                {slot.rainMm !== null ? `降水量 ${slot.rainMm.toFixed(1)}mm ` : ""}
                {slot.snowMm !== null ? `降雪量 ${slot.snowMm.toFixed(1)}mm` : ""}
                （予報）
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
