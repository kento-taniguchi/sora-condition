"use client";

// 予報時刻（3時間ごと）を選ぶボタンの並び。予報がある時刻だけを表示する。

import { formatLocalTime } from "@/lib/forecast";
import type { ForecastSlot } from "@/lib/types";

type Props = {
  /** 見出し（例：行き） */
  label: string;
  slots: ForecastSlot[];
  selectedDt: number | null;
  tz: number;
  now: number;
  onSelect: (dt: number) => void;
};

export function TimeChips({ label, slots, selectedDt, tz, now, onSelect }: Props) {
  return (
    <fieldset>
      <legend className="text-sm font-bold">{label}</legend>
      {slots.length === 0 ? (
        <p className="mt-1 text-sm text-muted">この日は選べる予報時刻がありません（予報データなし）。</p>
      ) : (
        <div className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {slots.map((s) => {
            const selected = s.dt === selectedDt;
            const isNow = s.dt <= now;
            return (
              <button
                key={s.dt}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(s.dt)}
                className={[
                  "flex min-h-12 flex-col items-center justify-center rounded-xl border text-base font-bold tabular-nums",
                  selected
                    ? "border-brand-700 bg-brand-700 text-white"
                    : "border-brand-100 bg-white text-brand-800 hover:border-brand-500 hover:bg-brand-50",
                ].join(" ")}
              >
                {formatLocalTime(s.dt, tz)}
                {isNow ? <span className="text-[11px] leading-none font-medium">今ごろ</span> : null}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
