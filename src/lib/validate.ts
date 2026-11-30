// 利用者の入力やリクエストの値をチェックする関数。画面とサーバーの両方で使う。

export const MAX_QUERY_LENGTH = 60;

export type QueryCheck = { ok: true; value: string } | { ok: false; message: string };

/** 都市名の入力をチェックする（前後の空白を取り除いてから判定） */
export function validateCityQuery(input: unknown): QueryCheck {
  if (typeof input !== "string") return { ok: false, message: "都市名を入力してください。" };
  // 全角スペースも含めて前後の空白を取り除き、連続する空白は1つにする
  const value = input.replace(/[\s　]+/g, " ").trim();
  if (value === "") return { ok: false, message: "都市名を入力してください。" };
  if (value.length > MAX_QUERY_LENGTH) {
    return { ok: false, message: `都市名は${MAX_QUERY_LENGTH}文字以内で入力してください。` };
  }
  // 制御文字や、検索に使わない記号が含まれていないか
  if (/[\u0000-\u001f\u007f<>{}[\]\\^`|;$%#@!?*=+~"]/.test(value)) {
    return { ok: false, message: "記号は使わずに、都市名だけを入力してください（例：福井市、Tokyo）。" };
  }
  if (/^[\d\s,.'-]+$/.test(value)) {
    return { ok: false, message: "都市名を文字で入力してください（例：福井市、Tokyo）。" };
  }
  return { ok: true, value };
}

export type CoordsCheck = { ok: true; lat: number; lon: number } | { ok: false };

/**
 * 緯度・経度をチェックし、小数点以下3桁（約100m単位）に丸める。
 * 丸めることで、細かすぎる位置情報を外部に送らず、キャッシュも効きやすくなる。
 */
export function parseCoords(latInput: unknown, lonInput: unknown): CoordsCheck {
  const lat = typeof latInput === "string" && latInput.trim() !== "" ? Number(latInput) : latInput;
  const lon = typeof lonInput === "string" && lonInput.trim() !== "" ? Number(lonInput) : lonInput;
  if (typeof lat !== "number" || typeof lon !== "number") return { ok: false };
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { ok: false };
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return { ok: false };
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return { ok: true, lat: round(lat), lon: round(lon) };
}
