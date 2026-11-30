// 「やりたいこと」の選択肢と、それぞれで注目する情報をまとめたファイル。

export type ActivityId = "outing" | "walk" | "shopping" | "laundry" | "free";

export type Activity = {
  id: ActivityId;
  label: string;
  /** 飾り用の絵文字（必ず文字と一緒に表示する） */
  emoji: string;
  /** 選択肢の下に出す短い説明 */
  description: string;
  /** 2つの時刻（行き・帰り）を選ぶかどうか */
  twoTimes: boolean;
  /** 時刻の初期値（現地時刻の「時」）。近い予報時刻を選ぶ */
  defaultHours: number[];
  /** 時刻を選ぶ欄の見出し */
  timeLabels: string[];
};

export const ACTIVITIES: Activity[] = [
  {
    id: "outing",
    label: "出かける",
    emoji: "🚶",
    description: "行きと帰りの天気を比べます",
    twoTimes: true,
    defaultHours: [9, 18],
    timeLabels: ["行き", "帰り"],
  },
  {
    id: "walk",
    label: "散歩する",
    emoji: "🌳",
    description: "気温・天気・雨・風を確認します",
    twoTimes: false,
    defaultHours: [9],
    timeLabels: ["散歩する時間"],
  },
  {
    id: "shopping",
    label: "買い物に行く",
    emoji: "🛍️",
    description: "出かける時間帯の天気を確認します",
    twoTimes: false,
    defaultHours: [15],
    timeLabels: ["出かける時間"],
  },
  {
    id: "laundry",
    label: "洗濯する",
    emoji: "👕",
    description: "干す時間帯の雨や風を確認します",
    twoTimes: false,
    defaultHours: [9],
    timeLabels: ["干す時間"],
  },
  {
    id: "free",
    label: "自由に天気を見る",
    emoji: "🔎",
    description: "日付と時間ごとの予報を見ます",
    twoTimes: false,
    defaultHours: [12],
    timeLabels: ["見たい時間"],
  },
];

export function getActivity(id: ActivityId): Activity {
  return ACTIVITIES.find((a) => a.id === id) ?? ACTIVITIES[ACTIVITIES.length - 1];
}

export function isActivityId(value: unknown): value is ActivityId {
  return typeof value === "string" && ACTIVITIES.some((a) => a.id === value);
}
