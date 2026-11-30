"use client";

// 「よく使う予定」の一覧（呼び出し・削除）と、今の選択を保存するフォーム。

import { useState, type FormEvent } from "react";
import { getActivity, type ActivityId } from "@/lib/activities";
import { describePlanHours, MAX_PLAN_NAME_LENGTH, type SavedPlan } from "@/lib/plans";

type ListProps = {
  plans: SavedPlan[];
  onApply: (plan: SavedPlan) => void;
  onRemove: (plan: SavedPlan) => void;
};

export function SavedPlanList({ plans, onApply, onRemove }: ListProps) {
  if (plans.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-bold">よく使う予定から選ぶ</p>
      <ul className="mt-1.5 flex flex-wrap gap-2">
        {plans.map((p) => {
          const activity = getActivity(p.activity);
          return (
            <li key={p.id} className="flex items-center rounded-full border border-brand-200 bg-white text-brand-800">
              <button type="button" onClick={() => onApply(p)} className="min-h-11 rounded-l-full py-1 pr-2 pl-4 text-left">
                <span className="font-bold">{p.name}</span>
                <span className="ml-1 text-xs">
                  （{activity.label}・{describePlanHours(p, activity.timeLabels)}）
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRemove(p)}
                aria-label={`よく使う予定「${p.name}」を削除`}
                className="grid size-11 place-items-center rounded-r-full text-lg text-slate-600 hover:bg-brand-50"
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type FormProps = {
  activity: ActivityId;
  /** 保存する時刻（現地時刻の「時」） */
  hours: number[];
  onSave: (name: string) => void;
};

export function SavePlanForm({ activity, hours, onSave }: FormProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const a = getActivity(activity);
  const summary = hours.length === 2 ? hours.map((h, i) => `${a.timeLabels[i]}${h}時`).join("・") : `${hours[0]}時`;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("予定の名前を入力してください（例：通勤、朝の散歩）。");
      return;
    }
    onSave(trimmed);
    setName("");
    setError(null);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-1.5">
      <label htmlFor="plan-name" className="text-sm font-bold">
        よく使う予定として保存（{a.label}・{summary}）
      </label>
      <div className="flex gap-2">
        <input
          id="plan-name"
          value={name}
          maxLength={MAX_PLAN_NAME_LENGTH}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          placeholder="例：通勤、朝の散歩"
          aria-invalid={error !== null}
          aria-describedby={error ? "plan-error" : "plan-help"}
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base aria-[invalid=true]:border-rose-600"
        />
        <button
          type="submit"
          className="min-h-12 shrink-0 rounded-xl border-2 border-brand-700 px-4 font-bold text-brand-800 hover:bg-brand-50"
        >
          保存
        </button>
      </div>
      {error ? (
        <p id="plan-error" role="alert" className="text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : (
        <p id="plan-help" className="text-xs text-muted">
          日付は保存しません。呼び出すと、そのとき選んでいる日付に当てはめます。
        </p>
      )}
    </form>
  );
}
