"use client";

// 画面に表示している予報を、短い文章としてコピーする部品。
// コピーできない環境では、文章を表示して手動でコピーできるようにする。

import { useRef, useState } from "react";

type Status = "idle" | "copied" | "manual";

export function ShareBox({ text }: { text: string }) {
  const [status, setStatus] = useState<{ text: string; value: Status }>({ text, value: "idle" });
  const areaRef = useRef<HTMLTextAreaElement>(null);
  // 表示している予報が変わったら、状態を最初に戻す
  const current = status.text === text ? status.value : "idle";

  async function copy() {
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error("unsupported");
      await navigator.clipboard.writeText(text);
      setStatus({ text, value: "copied" });
    } catch {
      setStatus({ text, value: "manual" });
      requestAnimationFrame(() => {
        areaRef.current?.focus();
        areaRef.current?.select();
      });
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={copy}
        className="min-h-12 w-full rounded-xl bg-brand-700 px-4 font-bold text-white hover:bg-brand-800 sm:w-auto"
      >
        予報を文章でコピー
      </button>
      <p role="status" className="min-h-5 text-sm text-brand-800">
        {current === "copied" ? "コピーしました。メッセージアプリなどに貼り付けられます。" : null}
        {current === "manual"
          ? "自動でコピーできませんでした。下の文章を選択して（スマホは長押し）、コピーしてください。"
          : null}
      </p>
      {current === "manual" ? (
        <textarea
          ref={areaRef}
          readOnly
          value={text}
          rows={6}
          aria-label="共有用の文章"
          className="w-full rounded-xl border border-slate-300 p-3 text-sm"
        />
      ) : (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 text-brand-700">コピーされる文章を見る</summary>
          <pre className="rounded-xl bg-slate-50 p-3 font-sans text-xs whitespace-pre-wrap">{text}</pre>
        </details>
      )}
    </div>
  );
}
