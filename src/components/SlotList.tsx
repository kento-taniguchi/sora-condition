"use client";

// 選んだ日の3時間ごとの予報一覧。行を押すと、その時間帯の「活動のヒント」を表示する。

import { formatLocalTime, formatValue, weatherEmoji, windDirectionLabel } from "@/lib/forecast";
import { getActivityHints, NO_HINT_MESSAGE } from "@/lib/hints";
import type { ForecastSlot } from "@/lib/types";

type Props = {
  slots: ForecastSlot[];
  timezoneOffset: number;
  selectedDt: number | null;
  onSelect: (dt: number) => void;
};

export function SlotList({ slots, timezoneOffset, selectedDt, onSelect }: Props) {
  return (
    <section aria-labelledby="slots-title">
      <h3 id="slots-title" className="text-base font-bold">
        3時間ごとの予報
        <span className="ml-2 text-sm font-normal text-muted">時間帯を押すと活動のヒントが表示されます</span>
      </h3>
      <ul className="mt-3 space-y-2">
        {slots.map((slot) => {
          const selected = slot.dt === selectedDt;
          const start = formatLocalTime(slot.dt, timezoneOffset);
          const end = formatLocalTime(slot.dt + 3 * 3600, timezoneOffset);
          const dir = windDirectionLabel(slot.windDeg);
          return (
            <li key={slot.dt}>
              <button
                type="button"
                onClick={() => onSelect(slot.dt)}
                aria-expanded={selected}
                aria-controls={`hint-${slot.dt}`}
                className={[
                  "w-full rounded-2xl border p-4 text-left transition-colors",
                  selected
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                    : "border-slate-200 bg-white hover:border-brand-200 hover:bg-brand-50/50",
                ].join(" ")}
              >
                <div className="flex items-center gap-3">
                  <div className="w-16 shrink-0">
                    <p className="text-xl font-bold tabular-nums">{start}</p>
                    <p className="text-xs text-muted tabular-nums">〜{end}</p>
                  </div>
                  <span aria-hidden="true" className="text-3xl">
                    {weatherEmoji(slot.condition)}
                  </span>
                  <p className="min-w-0 flex-1 font-medium">{slot.condition.description ?? "天気：データなし"}</p>
                  <p className="text-2xl font-bold tabular-nums">
                    {slot.temp !== null ? Math.round(slot.temp) : "--"}
                    <span className="text-base font-medium">℃</span>
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div className="rounded-lg bg-white/80 px-2 py-1.5 ring-1 ring-slate-100">
                    <dt className="text-xs text-muted">降水確率</dt>
                    <dd className="text-lg font-bold tabular-nums text-brand-800">{formatValue(slot.popPercent, "%")}</dd>
                  </div>
                  <div className="rounded-lg bg-white/80 px-2 py-1.5 ring-1 ring-slate-100">
                    <dt className="text-xs text-muted">湿度</dt>
                    <dd className="text-lg font-bold tabular-nums">{formatValue(slot.humidity, "%")}</dd>
                  </div>
                  <div className="rounded-lg bg-white/80 px-2 py-1.5 ring-1 ring-slate-100">
                    <dt className="text-xs text-muted">風速{dir ? `・${dir}` : ""}</dt>
                    <dd className="text-lg font-bold tabular-nums">{formatValue(slot.windSpeed, "m/s", 1)}</dd>
                  </div>
                </dl>
                {slot.rainMm !== null || slot.snowMm !== null ? (
                  <p className="mt-2 text-xs text-muted">
                    {slot.rainMm !== null ? `3時間の降水量：${slot.rainMm.toFixed(1)}mm ` : ""}
                    {slot.snowMm !== null ? `3時間の降雪量：${slot.snowMm.toFixed(1)}mm` : ""}
                  </p>
                ) : null}
              </button>
              {selected ? <HintBox id={`hint-${slot.dt}`} slot={slot} label={`${start}〜${end}`} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HintBox({ id, slot, label }: { id: string; slot: ForecastSlot; label: string }) {
  const hints = getActivityHints(slot);
  return (
    <div id={id} className="mt-2 rounded-2xl border border-amber-200 bg-amber-50 p-4" aria-live="polite">
      <p className="text-sm font-bold text-amber-950">活動のヒント（{label}の予報値による目安）</p>
      <ul className="mt-2 space-y-1.5 text-sm text-amber-950">
        {hints.length === 0 ? (
          <li>{NO_HINT_MESSAGE}</li>
        ) : (
          hints.map((h) => (
            <li key={h.id} className="flex gap-2">
              <span aria-hidden="true">{h.level === "caution" ? "⚠️" : "💡"}</span>
              <span>
                <span className="sr-only">{h.level === "caution" ? "注意：" : "参考："}</span>
                {h.message}
              </span>
            </li>
          ))
        )}
      </ul>
      <p className="mt-3 text-xs text-amber-900">
        予報値をもとにした簡易的な目安です。活動の可否や安全を判断するものではなく、警報・注意報の代わりにもなりません。
        気象庁の
        <a
          href="https://www.jma.go.jp/bosai/warning/"
          target="_blank"
          rel="noopener noreferrer"
          className="mx-0.5 font-bold underline"
        >
          警報・注意報
        </a>
        や
        <a
          href="https://www.wbgt.env.go.jp/"
          target="_blank"
          rel="noopener noreferrer"
          className="mx-0.5 font-bold underline"
        >
          環境省の暑さ指数（WBGT）
        </a>
        など、公式の情報もあわせて確認してください。
      </p>
    </div>
  );
}
