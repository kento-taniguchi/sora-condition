// GET /api/weather?lat=36.065&lon=136.222
// 指定した地点の「現在の天気」と「5日間・3時間ごとの予報」を返す。
// 受け取った座標は天気の取得だけに使い、保存しない。

import type { NextRequest } from "next/server";
import { parseCoords } from "@/lib/validate";
import { getWeather } from "@/server/openweather";
import { handleError, jsonError, jsonOk } from "@/server/respond";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const coords = parseCoords(params.get("lat"), params.get("lon"));
  if (!coords.ok) return jsonError("BAD_REQUEST", 400);

  try {
    const data = await getWeather(coords.lat, coords.lon);
    return jsonOk(data, data.warnings.length === 0 ? 300 : 0);
  } catch (err) {
    return handleError(err);
  }
}
