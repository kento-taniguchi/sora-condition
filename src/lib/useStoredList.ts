"use client";

// ブラウザの localStorage（この端末・このブラウザだけの保存場所）に一覧を保存し、React から使う仕組み。
// お気に入り地点と「よく使う予定」で共通に使う。
// 別のタブで変更した場合も、storage イベントで反映される。

import { useCallback, useSyncExternalStore } from "react";

type Parser<T> = (raw: string | null) => T[];

// 保存先（key）ごとの「読み込み済みの一覧」と「変更を知らせる相手」
const snapshots = new Map<string, unknown[]>();
const listeners = new Map<string, Set<() => void>>();
const EMPTY: never[] = [];

function listenersOf(key: string): Set<() => void> {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  return set;
}

function subscribeTo(key: string, listener: () => void): () => void {
  const set = listenersOf(key);
  set.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) {
      snapshots.delete(key);
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    set.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshotOf<T>(key: string, parse: Parser<T>): T[] {
  const cached = snapshots.get(key);
  if (cached) return cached as T[];
  let list: T[];
  try {
    list = parse(window.localStorage.getItem(key));
  } catch {
    list = [];
  }
  snapshots.set(key, list);
  return list;
}

/** 一覧を書き換えて保存する。保存に成功したら true（保存できない環境では false。画面上の一覧は更新する） */
function writeList<T>(key: string, parse: Parser<T>, fn: (current: T[]) => T[]): boolean {
  const next = fn(snapshotOf(key, parse));
  let saved = true;
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    saved = false;
  }
  snapshots.set(key, next);
  listenersOf(key).forEach((l) => l());
  return saved;
}

export function useStoredList<T>(key: string, parse: Parser<T>) {
  const subscribe = useCallback((listener: () => void) => subscribeTo(key, listener), [key]);
  const getSnapshot = useCallback(() => snapshotOf(key, parse), [key, parse]);
  const items = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY as T[]);
  const update = useCallback((fn: (current: T[]) => T[]) => writeList(key, parse, fn), [key, parse]);
  return { items, update };
}
