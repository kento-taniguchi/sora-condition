// 1つの予報時刻の値（天気・気温・湿度・降水確率・風速）を表示するカード。
// 「予報値」であることと、対象の日時をはっきり書く。

import { formatLocalDateTime, formatValue, weatherEmoji, windDirectionLabel } from "@/lib/forecast";
import type { ForecastSlot } from "@/lib/types";

type Props = {
  /** 例：行き・帰り。なければ null */
  label: string | null;
  slot: ForecastSlot | null;
  tz: number;
  /** 洗濯など、湿度を目立たせたいとき true */
  emphasizeHumidity?: boolean;
};

export function SlotCard({ label, slot, tz, emphasizeHumidity = false }: Props) {
  if (!slot) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
        {label ? <p className="text-sm font-bold">{label}</p> : null}
        <p className="mt-1 font-bold">予報データなし</p>
        <p className="text-sm text-muted">選んだ時刻に対応する予報がありません。別の時刻を選んでください。</p>
      </div>
    );
  }
  const dir = windDirectionLabel(slot.windDeg);
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-4">
      <p className="text-sm text-muted">
        {label ? <span className="mr-1 rounded-md bg-brand-100 px-2 py-0.5 font-bold text-brand-800">{label}</span> : null}
        <span className="font-bold text-ink tabular-nums">{formatLocalDateTime(slot.dt, tz)}</span>の予報
      </p>
      <div className="mt-2 flex items-center gap-3">
        <span aria-hidden="true" className="text-4xl leading-none">
          {weatherEmoji(slot.condition)}
        </span>
        <p className="min-w-0 flex-1 text-lg font-bold">{slot.condition.description ?? "天気：データなし"}</p>
        <p className="text-3xl font-bold tabular-nums">
          {slot.temp !== null ? slot.temp.toFixed(1) : "--"}
          <span className="text-base font-medium">℃</span>
          <span className="sr-only">（気温）</span>
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-brand-50 px-1 py-2">
          <dt className="text-xs text-muted">降水確率</dt>
          <dd className="text-xl font-bold tabular-nums text-brand-800">{formatValue(slot.popPercent, "%")}</dd>
        </div>
        <div className={`rounded-xl px-1 py-2 ${emphasizeHumidity ? "bg-brand-50" : "bg-slate-50"}`}>
          <dt className="text-xs text-muted">湿度</dt>
          <dd className="text-xl font-bold tabular-nums">{formatValue(slot.humidity, "%")}</dd>
        </div>
        <div className="rounded-xl bg-slate-50 px-1 py-2">
          <dt className="text-xs text-muted">風速{dir ? `（${dir}）` : ""}</dt>
          <dd className="text-xl font-bold tabular-nums">{formatValue(slot.windSpeed, "m/s", 1)}</dd>
        </div>
      </dl>
    </div>
  );
}
