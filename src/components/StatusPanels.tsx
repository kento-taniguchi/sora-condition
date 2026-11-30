// 読み込み中・エラー・設定が必要、などの「状態」を伝える部品。

import { ERROR_MESSAGES, type ClientErrorCode } from "@/lib/messages";

export function LoadingPanel({ label = "天気データを取得しています…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="rounded-2xl border border-brand-100 bg-brand-50/60 p-6">
      <p className="flex items-center gap-3 font-medium text-brand-800">
        <span
          aria-hidden="true"
          className="inline-block size-5 animate-spin rounded-full border-[3px] border-brand-200 border-t-brand-600"
        />
        {label}
      </p>
      <div aria-hidden="true" className="mt-5 space-y-3">
        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-brand-100" />
        <div className="h-4 w-full animate-pulse rounded bg-brand-100" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-brand-100" />
      </div>
    </div>
  );
}

export function ErrorPanel({ code, onRetry }: { code: ClientErrorCode; onRetry?: () => void }) {
  const msg = ERROR_MESSAGES[code];
  return (
    <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
      <p className="font-bold text-rose-900">{msg.title}</p>
      <p className="mt-2 text-sm text-rose-900">{msg.description}</p>
      {msg.retryable && onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-11 rounded-xl bg-rose-700 px-5 font-bold text-white hover:bg-rose-800"
        >
          もう一度読み込む
        </button>
      ) : null}
    </div>
  );
}

export function MissingKeyPanel() {
  return (
    <section
      aria-labelledby="setup-title"
      className="rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50 p-6"
    >
      <h2 id="setup-title" className="text-lg font-bold text-brand-800">
        天気データを使うための設定が必要です
      </h2>
      <p className="mt-2 text-sm">
        このアプリは OpenWeatherMap の天気データを使います。サーバーに APIキー（データを使うための合言葉）が
        まだ設定されていないため、天気を表示できません。
      </p>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm">
        <li>OpenWeatherMap で無料アカウントを作り、APIキーを確認する</li>
        <li>
          プロジェクトの <code className="rounded bg-white px-1">.env.local</code> に{" "}
          <code className="rounded bg-white px-1">OPENWEATHER_API_KEY=キー</code> と書く
          （公開版は Vercel の環境変数に設定）
        </li>
        <li>開発サーバーを起動し直す（Vercel の場合は再デプロイする）</li>
      </ol>
      <p className="mt-3 text-sm text-muted">詳しい手順は README の「準備：OpenWeatherMap の APIキー」をご覧ください。</p>
    </section>
  );
}
