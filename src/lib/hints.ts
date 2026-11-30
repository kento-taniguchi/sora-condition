// 予報値から「活動のヒント」を選ぶ条件をまとめたファイル。
// ここに書いた条件は README の「活動のヒントの表示条件」と同じ内容にしておくこと。
// あくまで予報値を使った簡易的な目安であり、安全や練習の可否を判断するものではない。

import type { ForecastSlot } from "./types";

export type HintLevel = "caution" | "info";

export type ActivityHint = {
  id: string;
  level: HintLevel;
  message: string;
};

/** 判定に使うしきい値（README にも同じ値を記載） */
export const HINT_THRESHOLDS = {
  /** 降水確率がこの値（％）以上なら「雨の予報」 */
  rainLikelyPop: 50,
  /** 降水確率がこの値（％）以上なら「雨の可能性」 */
  rainPossiblePop: 30,
  /** 3時間の降水量がこの値（mm）以上なら「雨の予報」 */
  rainLikelyMm: 1,
  /** 気温がこの値（℃）以上なら「気温が高い」 */
  hotTemp: 28,
  /** 気温がこの値（℃）以上で、湿度が humidHumidity 以上なら「蒸し暑い」 */
  warmTemp: 25,
  humidHumidity: 70,
  /** 気温がこの値（℃）以下なら「気温が低い」 */
  coldTemp: 5,
  /** 風速がこの値（m/s）以上なら「風が強い」 */
  strongWind: 10,
  /** 風速がこの値（m/s）以上なら「やや風が強い」 */
  breezyWind: 7,
} as const;

type Rule = {
  id: string;
  level: HintLevel;
  /** README 用の条件の説明 */
  condition: string;
  message: string;
  test: (slot: ForecastSlot) => boolean;
  /** 同時に出さない（より強い）ルールの id */
  suppressedBy?: string[];
};

const T = HINT_THRESHOLDS;
const isThunder = (s: ForecastSlot) => s.condition.id !== null && s.condition.id >= 200 && s.condition.id < 300;
const isSnow = (s: ForecastSlot) =>
  (s.condition.id !== null && s.condition.id >= 600 && s.condition.id < 700) || (s.snowMm ?? 0) > 0;

export const HINT_RULES: Rule[] = [
  {
    id: "thunder",
    level: "caution",
    condition: "天気が「雷雨」（天気ID 200番台）",
    message: "雷を伴う予報です。屋外での活動は見合わせも含めて検討し、雷鳴が聞こえたら建物や車の中へ移動しましょう。",
    test: isThunder,
  },
  {
    id: "rain-likely",
    level: "caution",
    condition: `降水確率 ${T.rainLikelyPop}％以上、または 3時間の降水量 ${T.rainLikelyMm}mm 以上`,
    message: "雨の予報があるため、室内練習も検討しましょう。",
    test: (s) => (s.popPercent ?? 0) >= T.rainLikelyPop || (s.rainMm ?? 0) >= T.rainLikelyMm,
  },
  {
    id: "rain-possible",
    level: "info",
    condition: `降水確率 ${T.rainPossiblePop}％以上 ${T.rainLikelyPop}％未満`,
    message: "雨が降る可能性があります。雨具やタオルを用意しておくと安心です。",
    test: (s) => (s.popPercent ?? 0) >= T.rainPossiblePop,
    suppressedBy: ["rain-likely"],
  },
  {
    id: "snow",
    level: "caution",
    condition: "天気が「雪」（天気ID 600番台）、または降雪量の予報がある",
    message: "雪の予報があります。足元や移動時の路面に注意しましょう。",
    test: isSnow,
  },
  {
    id: "hot",
    level: "caution",
    condition: `気温 ${T.hotTemp}℃以上`,
    message:
      "気温が高いため、水分補給や休憩を意識しましょう。暑さの危険度は湿度や日差しでも変わるため、暑さ指数（WBGT）も確認しましょう。",
    test: (s) => s.temp !== null && s.temp >= T.hotTemp,
  },
  {
    id: "humid",
    level: "info",
    condition: `気温 ${T.warmTemp}℃以上 ${T.hotTemp}℃未満 かつ 湿度 ${T.humidHumidity}％以上`,
    message: "蒸し暑くなる可能性があります。こまめな水分補給と休憩を心がけましょう。",
    test: (s) => s.temp !== null && s.temp >= T.warmTemp && s.humidity !== null && s.humidity >= T.humidHumidity,
    suppressedBy: ["hot"],
  },
  {
    id: "cold",
    level: "info",
    condition: `気温 ${T.coldTemp}℃以下`,
    message: "気温が低いため、防寒とウォーミングアップを十分に行いましょう。",
    test: (s) => s.temp !== null && s.temp <= T.coldTemp,
  },
  {
    id: "wind-strong",
    level: "caution",
    condition: `風速 ${T.strongWind}m/s 以上`,
    message: "風が強い予報です。屋外での活動時は、飛んでくる物や用具の転倒に注意しましょう。",
    test: (s) => s.windSpeed !== null && s.windSpeed >= T.strongWind,
  },
  {
    id: "wind-breezy",
    level: "info",
    condition: `風速 ${T.breezyWind}m/s 以上 ${T.strongWind}m/s 未満`,
    message: "やや風が強い予報です。フライの捕球やボールの流れに注意しましょう。",
    test: (s) => s.windSpeed !== null && s.windSpeed >= T.breezyWind,
    suppressedBy: ["wind-strong"],
  },
];

export const NO_HINT_MESSAGE =
  "この時間帯の予報値からは、特に目立つ注意点は見つかりませんでした。天気は変わることがあるため、出発前にも最新の情報を確認しましょう。";

/** 3時間ごとの予報1件に当てはまるヒントを返す。何も当てはまらなければ空の配列 */
export function getActivityHints(slot: ForecastSlot): ActivityHint[] {
  const matched = new Set(HINT_RULES.filter((r) => r.test(slot)).map((r) => r.id));
  return HINT_RULES.filter((r) => matched.has(r.id) && !(r.suppressedBy ?? []).some((id) => matched.has(id))).map(
    ({ id, level, message }) => ({ id, level, message }),
  );
}
