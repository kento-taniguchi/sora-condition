// お気に入り地点を、ブラウザの localStorage（この端末・このブラウザだけの保存場所）に保存する処理。
// 別の端末や別のブラウザとは共有されない。

import type { Place } from "./types";

export const FAVORITES_STORAGE_KEY = "sora-condition:favorites:v1";
export const MAX_FAVORITES = 10;

export const MAX_LABEL_LENGTH = 20;

/** label：利用者が付けた名前（例：自宅、職場）。付けていない場合は地点名と同じ */
export type FavoritePlace = Place & { id: string; label: string };

export function placeId(place: Pick<Place, "lat" | "lon">): string {
  return `${place.lat.toFixed(3)},${place.lon.toFixed(3)}`;
}

/** 保存されていた文字列を読み取る。壊れたデータや想定外の形は無視する */
export function parseFavorites(raw: string | null): FavoritePlace[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const result: FavoritePlace[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const { name, detail, lat, lon, label } = item as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim()) continue;
    if (typeof lat !== "number" || typeof lon !== "number") continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const place = { name: name.slice(0, 60), detail: typeof detail === "string" ? detail.slice(0, 120) : "", lat, lon };
    const id = placeId(place);
    if (result.some((f) => f.id === id)) continue;
    const cleanLabel = typeof label === "string" && label.trim() ? label.trim().slice(0, MAX_LABEL_LENGTH) : place.name;
    result.push({ ...place, id, label: cleanLabel });
    if (result.length >= MAX_FAVORITES) break;
  }
  return result;
}

export function addFavorite(list: FavoritePlace[], place: Place, label = ""): FavoritePlace[] {
  const id = placeId(place);
  if (list.some((f) => f.id === id)) return list;
  const cleanLabel = label.trim() ? label.trim().slice(0, MAX_LABEL_LENGTH) : place.name;
  return [...list, { ...place, id, label: cleanLabel }].slice(-MAX_FAVORITES);
}

export function removeFavorite(list: FavoritePlace[], id: string): FavoritePlace[] {
  return list.filter((f) => f.id !== id);
}
