// 2つの予報時刻の比較結果（表と短い文章）を表示する部品。

import { compareSlots, slotName } from "@/lib/compare";
import type { ForecastSlot } from "@/lib/types";

type Props = {
  a: ForecastSlot | null;
  b: ForecastSlot | null;
  tz: number;
  /** 列の見出しの前に付ける名前（例：行き・帰り）。なければ時刻だけ */
  labels?: [string, string];
};

export function CompareTable({ a, b, tz, labels }: Props) {
  if (!a || !b) {
    return <p className="text-sm text-muted">どちらかの時刻に予報データがないため、比べられません。</p>;
  }
  const nameA = slotName(a, b, tz);
  const nameB = slotName(b, a, tz);
  const result = compareSlots(a, b, labels ? labels[0] : nameA, labels ? labels[1] : nameB);

  if (result.sameSlot) {
    return <p className="rounded-xl bg-slate-50 p-3 text-sm">同じ時刻が選ばれています。比べたい別の時刻を選んでください。</p>;
  }

  return (
    <div className="space-y-3">
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">
          {nameA}と{nameB}の予報の比較
        </caption>
        <thead>
          <tr className="border-b border-slate-200 text-left">
            <th scope="col" className="w-20 py-2 font-medium text-muted">
              項目
            </th>
            <th scope="col" className="py-2 font-bold">
              {labels ? `${labels[0]}（${nameA}）` : nameA}
            </th>
            <th scope="col" className="py-2 font-bold">
              {labels ? `${labels[1]}（${nameB}）` : nameB}
            </th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r) => (
            <tr key={r.key} className="border-b border-slate-100">
              <th scope="row" className="py-2 text-left font-medium text-muted">
                {r.label}
              </th>
              <td className="py-2 font-bold tabular-nums">{r.a}</td>
              <td className="py-2 font-bold tabular-nums">{r.b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="space-y-1 text-sm" aria-live="polite">
        {result.rows.map((r) => (
          <li key={r.key} className="flex gap-2">
            <span aria-hidden="true" className="text-brand-600">
              ●
            </span>
            {r.sentence}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">
        比べているのは、{nameA}と{nameB}の3時間ごとの予報値です（地点の現地時刻）。どちらの時間帯にするかは、ご自身で判断してください。
      </p>
    </div>
  );
}
