// Route Handler の返事（レスポンス）を作る共通の処理。
// エラー時は「エラーの種類（code）」だけを返し、詳しい技術情報は返さない。

import type { ApiErrorBody, ApiErrorCode } from "@/lib/types";
import { WeatherApiError } from "./openweather";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function jsonOk(data: unknown, maxAgeSeconds = 0): Response {
  return Response.json(data, {
    headers: maxAgeSeconds > 0 ? { "Cache-Control": `private, max-age=${maxAgeSeconds}` } : NO_STORE,
  });
}

export function jsonError(code: ApiErrorCode, status: number): Response {
  const body: ApiErrorBody = { error: { code } };
  return Response.json(body, { status, headers: NO_STORE });
}

export function handleError(err: unknown): Response {
  if (err instanceof WeatherApiError) return jsonError(err.code, err.status);
  console.error("[api] unexpected error");
  return jsonError("UPSTREAM", 500);
}
