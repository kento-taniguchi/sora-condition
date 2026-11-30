"use client";

// 予報がある日だけ選べるカレンダー。日付は「選んだ地点の現地日付」で表示する。
// 予報期間（約5日）を含む週だけを並べるので、月をまたいでもすべての候補日が一度に見える。
// キーボード：矢印キーで予報のある日へ移動、Home/End で最初/最後の日へ移動。

import { useRef, type KeyboardEvent } from "react";
import { buildRangeWeeks, moveSelection, rangeLabel } from "@/lib/calendar";
import { formatDateKey } from "@/lib/forecast";

type Props = {
  availableDates: string[];
  selectedDate: string;
  todayKey: string;
  partialDates: Set<string>;
  onSelect: (dateKey: string) => void;
};

const WEEK_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

export function ForecastCalendar({ availableDates, selectedDate, todayKey, partialDates, onSelect }: Props) {
  const weeks = buildRangeWeeks(availableDates);
  const available = new Set(availableDates);
  const gridRef = useRef<HTMLDivElement>(null);
  const label = rangeLabel(availableDates);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const next = moveSelection(availableDates, selectedDate, e.key);
    if (!next) return;
    e.preventDefault();
    onSelect(next);
    requestAnimationFrame(() => {
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus();
    });
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <p className="mb-3 text-center text-lg font-bold">{label}</p>

      <div ref={gridRef} role="group" aria-label={`${label}の予報カレンダー`} onKeyDown={handleKeyDown}>
        <div className="grid grid-cols-7 text-center text-xs font-medium text-muted" aria-hidden="true">
          {WEEK_LABELS.map((w, i) => (
            <span key={w} className={i === 0 ? "text-rose-700" : i === 6 ? "text-brand-700" : undefined}>
              {w}
            </span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {weeks.flat().map((cell) => {
            const isAvailable = available.has(cell.dateKey);
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;
            const showMonth = cell.day === 1 || cell.dateKey === weeks[0][0].dateKey;
            const ariaLabel = `${formatDateKey(cell.dateKey)}${isToday ? "・今日" : ""}${
              isAvailable
                ? partialDates.has(cell.dateKey)
                  ? "・一部の時間帯のみ予報あり"
                  : "・予報あり"
                : "・予報データなし"
            }`;
            return (
              <button
                key={cell.dateKey}
                type="button"
                data-date={cell.dateKey}
                disabled={!isAvailable}
                aria-pressed={isSelected}
                aria-label={ariaLabel}
                title={isAvailable ? undefined : "この日の予報データはありません"}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onSelect(cell.dateKey)}
                className={[
                  "flex min-h-14 flex-col items-center justify-center rounded-xl tabular-nums transition-colors",
                  isSelected
                    ? "bg-brand-700 font-bold text-white shadow"
                    : isAvailable
                      ? "bg-brand-50 font-bold text-brand-800 hover:bg-brand-100"
                      : "cursor-not-allowed text-slate-400",
                ].join(" ")}
              >
                <span className="text-lg leading-tight">{showMonth ? `${cell.month}/${cell.day}` : cell.day}</span>
                <span
                  aria-hidden="true"
                  className={`h-3 text-[10px] leading-3 ${isSelected ? "text-white" : "text-brand-700"}`}
                >
                  {isToday ? "今日" : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        色のついた日付だけ選べます（予報は約5日先まで）。灰色の日は予報データがありません。
      </p>
    </div>
  );
}
