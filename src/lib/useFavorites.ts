"use client";

// お気に入り地点を React から使うための仕組み。
// localStorage は「外部の保存場所」なので、useSyncExternalStore で読み書きする。
// 別のタブで変更した場合も、storage イベントで反映される。

import { useCallback, useSyncExternalStore } from "react";
import {
  addFavorite,
  FAVORITES_STORAGE_KEY,
  loadFavorites,
  removeFavorite,
  saveFavorites,
  type FavoritePlace,
} from "./favorites";
import type { Place } from "./types";

const EMPTY: FavoritePlace[] = [];
const listeners = new Set<() => void>();
let snapshot: FavoritePlace[] | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === FAVORITES_STORAGE_KEY) {
      snapshot = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): FavoritePlace[] {
  if (snapshot === null) snapshot = loadFavorites();
  return snapshot;
}

function getServerSnapshot(): FavoritePlace[] {
  return EMPTY;
}

function update(next: FavoritePlace[]): boolean {
  const saved = saveFavorites(next);
  snapshot = next;
  listeners.forEach((l) => l());
  return saved;
}

export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const add = useCallback((place: Place) => update(addFavorite(getSnapshot(), place)), []);
  const remove = useCallback((id: string) => update(removeFavorite(getSnapshot(), id)), []);
  return { favorites, add, remove };
}
