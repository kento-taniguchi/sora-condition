// GET /api/geocode?q=福井市        … 都市名から候補（最大5件）を返す
// GET /api/geocode?lat=..&lon=..   … 座標から地名を返す（現在地の表示名に使う）

import type { NextRequest } from "next/server";
import { parseCoords, validateCityQuery } from "@/lib/validate";
import { reverseGeocode, searchCities } from "@/server/openweather";
import { handleError, jsonError, jsonOk } from "@/server/respond";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  try {
    if (params.has("q")) {
      const check = validateCityQuery(params.get("q"));
      if (!check.ok) return jsonError("BAD_REQUEST", 400);
      const candidates = await searchCities(check.value);
      return jsonOk({ candidates }, 3600);
    }

    const coords = parseCoords(params.get("lat"), params.get("lon"));
    if (!coords.ok) return jsonError("BAD_REQUEST", 400);
    const candidates = await reverseGeocode(coords.lat, coords.lon);
    return jsonOk({ candidates }, 3600);
  } catch (err) {
    return handleError(err);
  }
}
