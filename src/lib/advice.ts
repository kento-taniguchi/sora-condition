// 予定に合わせた「一言」と「短いコメント」を作るファイル。
// ・実際に取得した予報値と、下に書いた条件（しきい値）だけで決める
// ・データがない項目の条件は判定しない（無理にコメントを作らない）
// ・「安全」「必ず乾く」のような断定はしない
// ここの条件は README の「コメントの表示条件」と同じ内容にしておくこと。

import type { ActivityId } from "./activities";
import { formatLocalTime } from "./forecast";
import type { ForecastSlot } from "./types";

export const ADVICE_THRESHOLDS = {
  /** 降水確率がこの値（％）以上なら「雨の予報」 */
  rainLikelyPop: 50,
  /** 降水確率がこの値（％）以上なら「雨の可能性」 */
  rainPossiblePop: 30,
  /** 気温がこの値（℃）以上なら「気温が高め」 */
  hotTemp: 30,
  /** 気温がこの値（℃）以下なら「気温が低め」 */
  coldTemp: 5,
  /** 風速がこの値（m/s）以上なら「風が強い」 */
  strongWind: 10,
  /** 風速がこの値（m/s）以上なら「風がやや強め」 */
  breezyWind: 7,
  /** 同じ日の降水確率の最大と最小の差がこの値（ポイント）以上なら「時間帯によって違いがある」 */
  dayPopSpread: 30,
  /** 行きと帰りの降水確率の差がこの値（ポイント）以上なら、雨に備える方を伝える */
  outingPopDiff: 20,
  /** 行きと帰りの気温の差がこの値（℃）以上なら、気温差を伝える */
  outingTempDiff: 5,
} as const;

const T = ADVICE_THRESHOLDS;

export type AdviceLevel = "caution" | "info";

export type AdviceComment = {
  id: string;
  level: AdviceLevel;
  text: string;
  /** コメントの根拠（画面に一緒に表示する予報値） */
  basis: string;
};

export type Advice = {
  /** 予定に関係する一言 */
  headline: string;
  comments: AdviceComment[];
  /** 判定に使うデータが足りず、コメントを作らなかった場合 true */
  insufficient: boolean;
};

export const NO_CONCERN_HEADLINE = "選んだ時間帯の予報では、目立つ注意点は見つかりませんでした";
export const INSUFFICIENT_HEADLINE = "予報データが足りないため、コメントは表示していません";

const isThunder = (s: ForecastSlot) => s.condition.id !== null && s.condition.id >= 200 && s.condition.id < 300;
const isSnow = (s: ForecastSlot) => s.condition.id !== null && s.condition.id >= 600 && s.condition.id < 700;

/** 判定に使う値がひとつもない予報か */
function lacksData(s: ForecastSlot): boolean {
  return s.popPercent === null && s.temp === null && s.windSpeed === null && s.condition.id === null;
}

type Rule = {
  id: string;
  level: AdviceLevel;
  /** 一言として使う文（優先度の高い順に並べる） */
  headline: string;
  test: (s: ForecastSlot) => boolean;
  text: (activity: ActivityId) => string;
  basis: (s: ForecastSlot) => string;
};

const popBasis = (s: ForecastSlot) => `降水確率 ${s.popPercent}%`;
const windBasis = (s: ForecastSlot) => `風速 ${s.windSpeed?.toFixed(1)}m/s`;
const tempBasis = (s: ForecastSlot) => `気温 ${s.temp?.toFixed(1)}℃`;
const weatherBasis = (s: ForecastSlot) => `天気：${s.condition.description ?? "データなし"}`;

/** 1つの予報時刻に対する条件。上にあるものほど優先して一言に使う */
const RULES: Rule[] = [
  {
    id: "thunder",
    level: "caution",
    headline: "雷を伴う予報です",
    test: isThunder,
    text: () => "雷を伴う予報です。最新の気象情報や警報・注意報を確認しましょう。",
    basis: weatherBasis,
  },
  {
    id: "rain-likely",
    level: "caution",
    headline: "雨の予報です",
    test: (s) => s.popPercent !== null && s.popPercent >= T.rainLikelyPop,
    text: (a) =>
      a === "laundry"
        ? "雨の予報です。干す場所を考えておくとよさそうです。"
        : a === "free"
          ? "雨の予報です。"
          : "雨の予報です。傘や雨具があると安心です。",
    basis: popBasis,
  },
  {
    id: "snow",
    level: "caution",
    headline: "雪の予報です",
    test: isSnow,
    text: () => "雪の予報です。足元や路面に注意しましょう。",
    basis: weatherBasis,
  },
  {
    id: "wind-strong",
    level: "caution",
    headline: "風が強い予報です",
    test: (s) => s.windSpeed !== null && s.windSpeed >= T.strongWind,
    text: (a) =>
      a === "laundry"
        ? "風が強い予報です。洗濯物が飛ばされないよう注意しましょう。"
        : "風が強い予報です。飛んでくる物に注意しましょう。",
    basis: windBasis,
  },
  {
    id: "rain-possible",
    level: "info",
    headline: "雨が降る可能性があります",
    test: (s) => s.popPercent !== null && s.popPercent >= T.rainPossiblePop && s.popPercent < T.rainLikelyPop,
    text: (a) =>
      a === "laundry"
        ? "雨が降る可能性があります。急な雨に備えておくとよさそうです。"
        : a === "free"
          ? "雨が降る可能性があります。"
          : "雨が降る可能性があります。折りたたみ傘があると安心です。",
    basis: popBasis,
  },
  {
    id: "hot",
    level: "info",
    headline: "気温が高めの予報です",
    test: (s) => s.temp !== null && s.temp >= T.hotTemp,
    text: () =>
      "気温が高めの予報です。水分補給を心がけましょう。暑さによる危険度は気温だけでは決まらないため、暑さ指数（WBGT）も確認しましょう。",
    basis: tempBasis,
  },
  {
    id: "cold",
    level: "info",
    headline: "気温が低めの予報です",
    test: (s) => s.temp !== null && s.temp <= T.coldTemp,
    text: () => "気温が低めの予報です。上着など暖かい服装があると安心です。",
    basis: tempBasis,
  },
  {
    id: "wind-breezy",
    level: "info",
    headline: "風がやや強めの予報です",
    test: (s) => s.windSpeed !== null && s.windSpeed >= T.breezyWind && s.windSpeed < T.strongWind,
    text: (a) =>
      a === "laundry" ? "風がやや強めの予報です。洗濯物が飛ばされないよう注意しましょう。" : "風がやや強めの予報です。",
    basis: windBasis,
  },
];

type Matched = AdviceComment & { headline: string };

function matchRules(slot: ForecastSlot, activity: ActivityId, prefix = ""): Matched[] {
  return RULES.filter((r) => r.test(slot)).map((r) => ({
    id: prefix ? `${prefix}-${r.id}` : r.id,
    level: r.level,
    headline: r.headline,
    text: prefix ? `${prefix}：${r.text(activity)}` : r.text(activity),
    basis: r.basis(slot),
  }));
}

const strip = ({ id, level, text, basis }: Matched): AdviceComment => ({ id, level, text, basis });

/** 同じ日の降水確率に大きな差があれば、そのことを伝える */
function daySpreadComment(daySlots: ForecastSlot[], tz: number): AdviceComment | null {
  const withPop = daySlots.filter((s): s is ForecastSlot & { popPercent: number } => s.popPercent !== null);
  if (withPop.length < 2) return null;
  const min = withPop.reduce((a, b) => (b.popPercent < a.popPercent ? b : a));
  const max = withPop.reduce((a, b) => (b.popPercent > a.popPercent ? b : a));
  if (max.popPercent - min.popPercent < T.dayPopSpread) return null;
  return {
    id: "day-spread",
    level: "info",
    text: "この日は、時間帯によって降水確率に違いがあります。",
    basis: `降水確率 ${formatLocalTime(min.dt, tz)} ${min.popPercent}% ／ ${formatLocalTime(max.dt, tz)} ${max.popPercent}%`,
  };
}

/** 洗濯：選んだ時刻より後の同じ日に、雨の予報の時刻があれば伝える */
function laterRainComment(slot: ForecastSlot, daySlots: ForecastSlot[], tz: number): AdviceComment | null {
  const later = daySlots.find((s) => s.dt > slot.dt && s.popPercent !== null && s.popPercent >= T.rainLikelyPop);
  if (!later) return null;
  return {
    id: "later-rain",
    level: "info",
    text: `この日は、${formatLocalTime(later.dt, tz)}の予報で降水確率が高くなります。`,
    basis: `${formatLocalTime(later.dt, tz)}の降水確率 ${later.popPercent}%`,
  };
}

/**
 * 1つの時間帯について、一言とコメントを作る（散歩・買い物・洗濯・自由に見る）。
 * daySlots には同じ日の予報を渡す（時間帯による違いを伝えるため）。
 */
export function adviseSlot(
  activity: ActivityId,
  slot: ForecastSlot | null,
  daySlots: ForecastSlot[],
  tz: number,
): Advice {
  if (!slot || lacksData(slot)) return { headline: INSUFFICIENT_HEADLINE, comments: [], insufficient: true };

  const matched = matchRules(slot, activity);
  const comments = matched.map(strip);
  if (activity === "laundry") {
    const later = laterRainComment(slot, daySlots, tz);
    if (later) comments.push(later);
  }
  const spread = daySpreadComment(daySlots, tz);
  if (spread && !comments.some((c) => c.id === "later-rain")) comments.push(spread);

  const headline = matched[0] ? `選んだ時間帯は、${matched[0].headline}` : NO_CONCERN_HEADLINE;
  return { headline, comments, insufficient: false };
}

/** 出かける：行きと帰りの2つの時間帯から、一言とコメントを作る */
export function adviseOuting(go: ForecastSlot | null, back: ForecastSlot | null): Advice {
  if (!go || !back || lacksData(go) || lacksData(back)) {
    return { headline: INSUFFICIENT_HEADLINE, comments: [], insufficient: true };
  }

  const goMatched = matchRules(go, "outing", "行き");
  const backMatched = matchRules(back, "outing", "帰り");
  const comments: AdviceComment[] = [...goMatched, ...backMatched].map(strip);

  const gp = go.popPercent;
  const bp = back.popPercent;
  let headline: string | null = null;

  if (isThunder(go) || isThunder(back)) {
    headline = `${isThunder(go) && isThunder(back) ? "行きも帰りも" : isThunder(go) ? "行きの時間帯は" : "帰りの時間帯は"}、雷を伴う予報です`;
  } else if (gp !== null && bp !== null) {
    if (gp >= T.rainLikelyPop && bp >= T.rainLikelyPop) {
      headline = "行きも帰りも、雨に備えておくとよさそうです";
    } else if (bp >= T.rainPossiblePop && bp - gp >= T.outingPopDiff) {
      headline = "帰りの時間帯は、雨に備えておくとよさそうです";
      comments.push({
        id: "back-wetter",
        level: "info",
        text: "帰りの時間帯のほうが、行きより降水確率が高い予報です。",
        basis: `降水確率 行き ${gp}% → 帰り ${bp}%`,
      });
    } else if (gp >= T.rainPossiblePop && gp - bp >= T.outingPopDiff) {
      headline = "行きの時間帯は、雨に備えておくとよさそうです";
      comments.push({
        id: "go-wetter",
        level: "info",
        text: "行きの時間帯のほうが、帰りより降水確率が高い予報です。",
        basis: `降水確率 行き ${gp}% → 帰り ${bp}%`,
      });
    }
  }

  if (go.temp !== null && back.temp !== null) {
    const diff = Math.abs(go.temp - back.temp);
    if (diff >= T.outingTempDiff) {
      comments.push({
        id: "temp-diff",
        level: "info",
        text: `行きと帰りで気温に約${Math.round(diff)}℃の差があります。脱ぎ着しやすい服装が便利です。`,
        basis: `気温 行き ${go.temp.toFixed(1)}℃ → 帰り ${back.temp.toFixed(1)}℃`,
      });
    }
  }

  if (!headline) {
    const top = [...goMatched, ...backMatched].sort((a, b) => ruleRank(a.id) - ruleRank(b.id))[0];
    if (top) headline = `${top.id.startsWith("行き") ? "行き" : "帰り"}の時間帯は、${top.headline}`;
  }
  return { headline: headline ?? "行きと帰りの予報では、目立つ注意点は見つかりませんでした", comments, insufficient: false };
}

function ruleRank(id: string): number {
  const ruleId = id.replace(/^(行き|帰り)-/, "");
  const index = RULES.findIndex((r) => r.id === ruleId);
  return index === -1 ? RULES.length : index;
}
