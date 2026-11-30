"use client";

// 「やりたいこと」を選ぶ部品。選んだ内容に合わせて、時刻の選び方やコメントが変わる。
// ラジオボタンと同じ動き（1つだけ選べる・矢印キーで移動）にしている。

import { useRef, type KeyboardEvent } from "react";
import { ACTIVITIES, type ActivityId } from "@/lib/activities";

type Props = {
  value: ActivityId | null;
  onChange: (id: ActivityId) => void;
};

export function ActivityPicker({ value, onChange }: Props) {
  const groupRef = useRef<HTMLDivElement>(null);
  const focusIndex = value ? ACTIVITIES.findIndex((a) => a.id === value) : 0;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const next = ACTIVITIES[(focusIndex + step + ACTIVITIES.length) % ACTIVITIES.length];
    onChange(next.id);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-activity="${next.id}"]`)?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label="やりたいこと"
      onKeyDown={handleKeyDown}
      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
    >
      {ACTIVITIES.map((a, i) => {
        const checked = a.id === value;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={checked}
            data-activity={a.id}
            tabIndex={i === focusIndex ? 0 : -1}
            onClick={() => onChange(a.id)}
            className={[
              "flex min-h-20 flex-col items-start justify-center rounded-2xl border-2 px-3 py-2 text-left transition-colors",
              a.id === "free" ? "col-span-2 sm:col-span-1" : "",
              checked
                ? "border-brand-700 bg-brand-700 text-white"
                : "border-brand-100 bg-white text-ink hover:border-brand-500 hover:bg-brand-50",
            ].join(" ")}
          >
            <span className="flex items-center gap-2 text-base font-bold">
              <span aria-hidden="true">{a.emoji}</span>
              {a.label}
              {checked ? <span className="sr-only">（選択中）</span> : null}
            </span>
            <span className={`mt-0.5 text-xs ${checked ? "text-white" : "text-muted"}`}>{a.description}</span>
          </button>
        );
      })}
    </div>
  );
}
