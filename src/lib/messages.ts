// エラーの種類ごとに、利用者向けの日本語メッセージと対処方法を決めるファイル。
// 技術的なエラー文はそのまま見せず、「何が起きて、どうすればよいか」を伝える。

import type { ApiErrorCode } from "./types";

export type ClientErrorCode = ApiErrorCode | "OFFLINE";

export type FriendlyError = {
  title: string;
  description: string;
  /** 再試行ボタンを出すかどうか */
  retryable: boolean;
};

export const ERROR_MESSAGES: Record<ClientErrorCode, FriendlyError> = {
  MISSING_KEY: {
    title: "天気データを使うための設定が必要です",
    description:
      "サーバーに OpenWeatherMap の APIキーが設定されていません。管理者は README の「準備：OpenWeatherMap の APIキー」を見て、環境変数 OPENWEATHER_API_KEY を設定してください。",
    retryable: false,
  },
  INVALID_KEY: {
    title: "天気データの利用が認証されませんでした",
    description:
      "APIキーが正しくないか、まだ有効になっていない可能性があります。新しく作ったキーは有効になるまで最大2時間ほどかかります。時間をおいて再試行してください。",
    retryable: true,
  },
  RATE_LIMIT: {
    title: "アクセスが集中しています",
    description: "天気データの利用回数の上限に達しました。1分ほど待ってから再試行してください。",
    retryable: true,
  },
  NOT_FOUND: {
    title: "データが見つかりませんでした",
    description: "指定した地点のデータが見つかりませんでした。別の地点で試してください。",
    retryable: false,
  },
  BAD_REQUEST: {
    title: "入力内容を確認してください",
    description: "検索の内容を読み取れませんでした。地名を入力し直してください。",
    retryable: false,
  },
  UPSTREAM: {
    title: "天気データを取得できませんでした",
    description: "天気データの提供元で一時的な問題が起きている可能性があります。少し待ってから再試行してください。",
    retryable: true,
  },
  NETWORK: {
    title: "天気データの提供元に接続できませんでした",
    description: "通信に時間がかかっているか、一時的に接続できません。少し待ってから再試行してください。",
    retryable: true,
  },
  INVALID_DATA: {
    title: "受け取ったデータを読み取れませんでした",
    description: "天気データの形式が想定と異なりました。少し待ってから再試行してください。",
    retryable: true,
  },
  OFFLINE: {
    title: "通信できませんでした",
    description: "インターネットに接続されているか確認してから、再試行してください。",
    retryable: true,
  },
};

/** 一部のデータが取れなかったときの注意文 */
export function partialWarning(missing: "current" | "forecast"): string {
  return missing === "current"
    ? "現在の天気を取得できませんでした。予報のみ表示しています。"
    : "予報を取得できませんでした。現在の天気のみ表示しています。";
}
