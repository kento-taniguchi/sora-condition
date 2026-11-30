// 予定に関係する「一言」と、その根拠になるコメントを表示する部品。

import type { Advice } from "@/lib/advice";

export function AdvicePanel({ advice, laundry }: { advice: Advice; laundry: boolean }) {
  return (
    <div aria-live="polite" className="rounded-2xl bg-brand-50 p-4 sm:p-5">
      <p className="text-xs font-bold text-brand-700">予定に関係する一言</p>
      <p className="mt-1 text-xl leading-snug font-bold text-brand-800">{advice.headline}</p>

      {advice.comments.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {advice.comments.map((c) => (
            <li key={c.id} className="flex gap-2 rounded-xl bg-white p-3 text-sm">
              <span aria-hidden="true" className="shrink-0">
                {c.level === "caution" ? "⚠️" : "💡"}
              </span>
              <span>
                <span className="sr-only">{c.level === "caution" ? "注意：" : "参考："}</span>
                {c.text}
                <span className="mt-0.5 block text-xs text-muted">根拠：{c.basis}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {laundry && !advice.insufficient ? (
        <p className="mt-3 text-xs text-muted">
          乾き具合は日差しや干し方などでも変わるため、このアプリでは「乾くかどうか」は判断していません。
        </p>
      ) : null}
      <p className="mt-3 text-xs text-muted">
        一言とコメントは、下の予報値から決めた目安です。予報は変わることがあります。予定を決めるときは最新の情報も確認してください。
      </p>
    </div>
  );
}
