"use client";

// 「別の時間帯と比べる」部品。比べる日付と時刻を選ぶと、比較結果を表示する。
// 別の日の時間帯（例：今日と明日の同じ時刻）とも比べられる。

import { useState } from "react";
import { formatDateKey, type DayForecast } from "@/lib/forecast";
import type { ForecastSlot } from "@/lib/types";
import { CompareTable } from "./CompareTable";
import { TimeChips } from "./TimeChips";

type Props = {
  base: ForecastSlot;
  baseDateKey: string;
  days: DayForecast[];
  tz: number;
  now: number;
  todayKey: string;
};

export function ComparePanel({ base, baseDateKey, days, tz, now, todayKey }: Props) {
  const [open, setOpen] = useState(false);
  const [dateKey, setDateKey] = useState<string | null>(null);
  const [dt, setDt] = useState<number | null>(null);

  const day = days.find((d) => d.dateKey === (dateKey ?? baseDateKey)) ?? days[0];
  // 初期値：同じ日の「次の予報時刻」。なければ前の時刻
  const fallback =
    day?.slots.find((s) => s.dt > base.dt) ?? day?.slots.find((s) => s.dt !== base.dt) ?? null;
  const other = day?.slots.find((s) => s.dt === dt) ?? fallback;

  return (
    <section aria-labelledby="compare-title" className="rounded-2xl border border-slate-200 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="compare-title" className="text-lg font-bold">
          別の時間帯と比べる
        </h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="compare-body"
          onClick={() => setOpen((v) => !v)}
          className="min-h-11 rounded-xl border border-brand-200 px-4 text-sm font-bold text-brand-800 hover:bg-brand-50"
        >
          {open ? "閉じる" : "比べる時間帯を選ぶ"}
        </button>
      </div>
      {open ? (
        <div id="compare-body" className="mt-4 space-y-4">
          <fieldset>
            <legend className="text-sm font-bold">比べる日付</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {days.map((d) => {
                const selected = d.dateKey === day?.dateKey;
                return (
                  <button
                    key={d.dateKey}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setDateKey(d.dateKey);
                      setDt(null);
                    }}
                    className={[
                      "min-h-11 rounded-xl border px-3 text-sm font-bold",
                      selected
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-brand-100 bg-white text-brand-800 hover:bg-brand-50",
                    ].join(" ")}
                  >
                    {formatDateKey(d.dateKey)}
                    {d.dateKey === todayKey ? "・今日" : ""}
                  </button>
                );
              })}
            </div>
          </fieldset>
          {day ? (
            <TimeChips label="比べる時刻" slots={day.slots} selectedDt={other?.dt ?? null} tz={tz} now={now} onSelect={setDt} />
          ) : null}
          <CompareTable a={base} b={other} tz={tz} />
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted">例：12時と15時、今日と明日の同じ時刻 など</p>
      )}
    </section>
  );
}
