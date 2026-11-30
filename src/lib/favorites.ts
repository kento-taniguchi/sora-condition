// お気に入り地点を、ブラウザの localStorage（この端末・このブラウザだけの保存場所）に保存する処理。
// 別の端末や別のブラウザとは共有されない。

import type { Place } from "./types";

export const FAVORITES_STORAGE_KEY = "sora-condition:favorites:v1";
export const MAX_FAVORITES = 10;

export type FavoritePlace = Place & { id: string };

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
    const { name, detail, lat, lon } = item as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim()) continue;
    if (typeof lat !== "number" || typeof lon !== "number") continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const place = { name: name.slice(0, 60), detail: typeof detail === "string" ? detail.slice(0, 120) : "", lat, lon };
    const id = placeId(place);
    if (result.some((f) => f.id === id)) continue;
    result.push({ ...place, id });
    if (result.length >= MAX_FAVORITES) break;
  }
  return result;
}

export function addFavorite(list: FavoritePlace[], place: Place): FavoritePlace[] {
  const id = placeId(place);
  if (list.some((f) => f.id === id)) return list;
  return [...list, { ...place, id }].slice(-MAX_FAVORITES);
}

export function removeFavorite(list: FavoritePlace[], id: string): FavoritePlace[] {
  return list.filter((f) => f.id !== id);
}

export function loadFavorites(): FavoritePlace[] {
  try {
    return parseFavorites(window.localStorage.getItem(FAVORITES_STORAGE_KEY));
  } catch {
    return [];
  }
}

/** 保存に成功したら true（プライベートモードなどで保存できない場合は false） */
export function saveFavorites(list: FavoritePlace[]): boolean {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
