// 「よく使う予定」（例：通勤 行き8時・帰り18時）を扱うファイル。
// 日付は保存せず、使うときに選んだ日付に当てはめる。
// 保存先はブラウザの localStorage（この端末・このブラウザだけ）。

import { isActivityId, type ActivityId } from "./activities";
import { localHourOf } from "./forecast";
import type { ForecastSlot } from "./types";

export const PLANS_STORAGE_KEY = "sora-yotei:plans:v1";
export const MAX_PLANS = 10;
export const MAX_PLAN_NAME_LENGTH = 20;

export type SavedPlan = {
  id: string;
  name: string;
  activity: ActivityId;
  /** 現地時刻の「時」（0〜23）。1つ、または行き・帰りの2つ */
  hours: number[];
};

/**
 * 指定した「時」に最も近い予報時刻を探す（同じ近さなら早い方）。
 * 近い予報が2時間より離れている場合は、無理に当てはめず null（予報データなし）を返す。
 */
export const MAX_HOUR_GAP = 2;

export function nearestSlot(slots: ForecastSlot[], hour: number, tz: number): ForecastSlot | null {
  let best: ForecastSlot | null = null;
  let bestGap = Infinity;
  for (const s of slots) {
    const gap = Math.abs(localHourOf(s.dt, tz) - hour);
    if (gap < bestGap) {
      best = s;
      bestGap = gap;
    }
  }
  return best && bestGap <= MAX_HOUR_GAP ? best : null;
}

const validHour = (h: unknown): h is number => typeof h === "number" && Number.isInteger(h) && h >= 0 && h <= 23;

export function parsePlans(raw: string | null): SavedPlan[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const result: SavedPlan[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const { id, name, activity, hours } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof name !== "string" || !name.trim()) continue;
    if (!isActivityId(activity)) continue;
    if (!Array.isArray(hours) || hours.length < 1 || hours.length > 2 || !hours.every(validHour)) continue;
    if (result.some((p) => p.id === id)) continue;
    result.push({ id, name: name.trim().slice(0, MAX_PLAN_NAME_LENGTH), activity, hours: hours as number[] });
    if (result.length >= MAX_PLANS) break;
  }
  return result;
}

export function addPlan(list: SavedPlan[], plan: Omit<SavedPlan, "id">, id: string): SavedPlan[] {
  const next: SavedPlan = { ...plan, id, name: plan.name.trim().slice(0, MAX_PLAN_NAME_LENGTH) };
  return [...list, next].slice(-MAX_PLANS);
}

/** 予定を区別するための ID を作る */
export function newPlanId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function removePlan(list: SavedPlan[], id: string): SavedPlan[] {
  return list.filter((p) => p.id !== id);
}

/** 「行き8時・帰り18時」のような説明 */
export function describePlanHours(plan: SavedPlan, labels: string[]): string {
  if (plan.hours.length === 1) return `${plan.hours[0]}時`;
  return plan.hours.map((h, i) => `${labels[i] ?? ""}${h}時`).join("・");
}
