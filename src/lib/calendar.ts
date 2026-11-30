// カレンダー表示のための日付計算。日付はすべて "YYYY-MM-DD" の文字列で扱い、
// 端末のタイムゾーンに左右されないよう UTC の Date だけを使う。

export type CalendarCell = {
  dateKey: string;
  month: number;
  day: number;
};

const pad2 = (n: number) => String(n).padStart(2, "0");

function fromKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toKey(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** 日付を days 日ずらす */
export function addDays(dateKey: string, days: number): string {
  const d = fromKey(dateKey);
  d.setUTCDate(d.getUTCDate() + days);
  return toKey(d);
}

/**
 * 予報がある期間を含む週（日曜はじまり）を並べたカレンダーを作る。
 * 月をまたぐ場合も、すべての候補日が一度に見えるようにするため、月単位ではなく週単位で作る。
 */
export function buildRangeWeeks(dateKeys: string[]): CalendarCell[][] {
  if (dateKeys.length === 0) return [];
  const sorted = [...dateKeys].sort();
  const first = fromKey(sorted[0]);
  const last = fromKey(sorted[sorted.length - 1]);
  const cursor = new Date(first);
  cursor.setUTCDate(first.getUTCDate() - first.getUTCDay());
  const end = new Date(last);
  end.setUTCDate(last.getUTCDate() + (6 - last.getUTCDay()));

  const weeks: CalendarCell[][] = [];
  while (cursor <= end) {
    const week: CalendarCell[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({ dateKey: toKey(cursor), month: cursor.getUTCMonth() + 1, day: cursor.getUTCDate() });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

/** カレンダーの見出し（例：「2026年11月〜12月」） */
export function rangeLabel(dateKeys: string[]): string {
  if (dateKeys.length === 0) return "";
  const sorted = [...dateKeys].sort();
  const [y1, m1] = sorted[0].split("-").map(Number);
  const [y2, m2] = sorted[sorted.length - 1].split("-").map(Number);
  if (y1 === y2 && m1 === m2) return `${y1}年${m1}月`;
  if (y1 === y2) return `${y1}年${m1}月〜${m2}月`;
  return `${y1}年${m1}月〜${y2}年${m2}月`;
}

/** 矢印キーでの移動先を、選べる日付の中から探す */
export function moveSelection(available: string[], current: string, key: string): string | null {
  const sorted = [...available].sort();
  const index = sorted.indexOf(current);
  if (index === -1) return sorted[0] ?? null;
  switch (key) {
    case "ArrowLeft":
      return sorted[index - 1] ?? null;
    case "ArrowRight":
      return sorted[index + 1] ?? null;
    case "ArrowUp": {
      const target = addDays(current, -7);
      return [...sorted].reverse().find((k) => k <= target) ?? null;
    }
    case "ArrowDown": {
      const target = addDays(current, 7);
      return sorted.find((k) => k >= target) ?? null;
    }
    case "Home":
      return sorted[0] ?? null;
    case "End":
      return sorted[sorted.length - 1] ?? null;
    default:
      return null;
  }
}
