import { describe, expect, it } from "vitest";
import { adviseOuting, adviseSlot, ADVICE_THRESHOLDS as T, INSUFFICIENT_HEADLINE, NO_CONCERN_HEADLINE } from "./advice";
import { JST, jst, makeSlot, NO_CONDITION, RAIN, SNOW, THUNDER } from "./test-helpers";

const ids = (a: { comments: { id: string }[] }) => a.comments.map((c) => c.id);

describe("adviseSlot（1つの時間帯の一言とコメント）", () => {
  it("目立つ条件がなければ、注意点なしの一言を出す", () => {
    const s = makeSlot(jst(2, 9));
    const a = adviseSlot("walk", s, [s], JST);
    expect(a.headline).toBe(NO_CONCERN_HEADLINE);
    expect(a.comments).toEqual([]);
    expect(a.insufficient).toBe(false);
  });

  it("降水確率のしきい値で「雨の予報」「雨の可能性」を出し分ける", () => {
    const likely = makeSlot(jst(2, 9), { popPercent: T.rainLikelyPop });
    const possible = makeSlot(jst(2, 9), { popPercent: T.rainPossiblePop });
    const below = makeSlot(jst(2, 9), { popPercent: T.rainPossiblePop - 1 });
    expect(ids(adviseSlot("shopping", likely, [likely], JST))).toEqual(["rain-likely"]);
    expect(ids(adviseSlot("shopping", possible, [possible], JST))).toEqual(["rain-possible"]);
    expect(ids(adviseSlot("shopping", below, [below], JST))).toEqual([]);
    expect(adviseSlot("shopping", likely, [likely], JST).headline).toBe("選んだ時間帯は、雨の予報です");
  });

  it("やりたいことに合わせて文面を変える（買い物は傘、洗濯は干す場所）", () => {
    const s = makeSlot(jst(2, 9), { popPercent: 70 });
    expect(adviseSlot("shopping", s, [s], JST).comments[0].text).toContain("傘");
    expect(adviseSlot("laundry", s, [s], JST).comments[0].text).toContain("干す場所");
  });

  it("コメントには根拠の予報値を付ける", () => {
    const s = makeSlot(jst(2, 9), { popPercent: 60 });
    expect(adviseSlot("walk", s, [s], JST).comments[0].basis).toBe("降水確率 60%");
  });

  it("雷・雪・風・気温の条件", () => {
    const thunder = makeSlot(jst(2, 9), { condition: THUNDER });
    expect(adviseSlot("walk", thunder, [thunder], JST).headline).toBe("選んだ時間帯は、雷を伴う予報です");
    const snow = makeSlot(jst(2, 9), { condition: SNOW });
    expect(ids(adviseSlot("walk", snow, [snow], JST))).toContain("snow");
    const strong = makeSlot(jst(2, 9), { windSpeed: T.strongWind });
    const breezy = makeSlot(jst(2, 9), { windSpeed: T.breezyWind });
    expect(ids(adviseSlot("walk", strong, [strong], JST))).toEqual(["wind-strong"]);
    expect(ids(adviseSlot("walk", breezy, [breezy], JST))).toEqual(["wind-breezy"]);
    const hot = makeSlot(jst(2, 9), { temp: T.hotTemp });
    const cold = makeSlot(jst(2, 9), { temp: T.coldTemp });
    expect(ids(adviseSlot("walk", hot, [hot], JST))).toEqual(["hot"]);
    expect(ids(adviseSlot("walk", cold, [cold], JST))).toEqual(["cold"]);
  });

  it("優先度の高い条件を一言に使う（雨＞やや強い風）", () => {
    const s = makeSlot(jst(2, 9), { popPercent: 80, windSpeed: 8 });
    expect(adviseSlot("walk", s, [s], JST).headline).toBe("選んだ時間帯は、雨の予報です");
  });

  it("同じ日に降水確率の差が大きいときは、時間帯による違いを伝える", () => {
    const day = [makeSlot(jst(2, 9), { popPercent: 0 }), makeSlot(jst(2, 15), { popPercent: T.dayPopSpread })];
    const a = adviseSlot("walk", day[0], day, JST);
    expect(ids(a)).toContain("day-spread");
    expect(a.comments.find((c) => c.id === "day-spread")?.basis).toBe("降水確率 09:00 0% ／ 15:00 30%");
  });

  it("洗濯：後の時間帯に雨の予報があれば伝える。乾くかどうかの断定はしない", () => {
    const day = [makeSlot(jst(2, 9)), makeSlot(jst(2, 15), { popPercent: 60, condition: RAIN })];
    const a = adviseSlot("laundry", day[0], day, JST);
    expect(ids(a)).toContain("later-rain");
    const all = [a.headline, ...a.comments.map((c) => c.text)].join("");
    expect(all).not.toMatch(/乾きます|乾く予報|外干しできます|外干し可能/);
  });

  it("データがない場合はコメントを作らない", () => {
    const empty = makeSlot(jst(2, 9), { temp: null, popPercent: null, windSpeed: null, condition: NO_CONDITION });
    expect(adviseSlot("walk", empty, [empty], JST)).toEqual({ headline: INSUFFICIENT_HEADLINE, comments: [], insufficient: true });
    expect(adviseSlot("walk", null, [], JST).insufficient).toBe(true);
  });

  it("一部の値だけない場合は、ある値だけで判定する", () => {
    const s = makeSlot(jst(2, 9), { popPercent: null, windSpeed: 12 });
    expect(ids(adviseSlot("walk", s, [s], JST))).toEqual(["wind-strong"]);
  });

  it("断定的な表現を使わない", () => {
    const slots = [
      makeSlot(jst(2, 9), { popPercent: 90, condition: THUNDER, windSpeed: 15, temp: 35 }),
      makeSlot(jst(2, 12), { temp: 0, condition: SNOW }),
    ];
    for (const act of ["walk", "shopping", "laundry", "free"] as const) {
      for (const s of slots) {
        const a = adviseSlot(act, s, slots, JST);
        const text = [a.headline, ...a.comments.map((c) => c.text)].join("");
        expect(text).not.toMatch(/安全です|絶対|必ず|危険です|中止してください/);
      }
    }
  });
});

describe("adviseOuting（行きと帰り）", () => {
  it("帰りの降水確率が高いときは、帰りの雨に備える一言を出す", () => {
    const go = makeSlot(jst(2, 9), { popPercent: 10 });
    const back = makeSlot(jst(2, 18), { popPercent: 10 + T.outingPopDiff + 10 });
    const a = adviseOuting(go, back);
    expect(a.headline).toBe("帰りの時間帯は、雨に備えておくとよさそうです");
    expect(a.comments.find((c) => c.id === "back-wetter")?.basis).toBe("降水確率 行き 10% → 帰り 40%");
  });

  it("行きの降水確率が高いときは、行きの雨に備える一言を出す", () => {
    const a = adviseOuting(makeSlot(jst(2, 9), { popPercent: 40 }), makeSlot(jst(2, 18), { popPercent: 0 }));
    expect(a.headline).toBe("行きの時間帯は、雨に備えておくとよさそうです");
  });

  it("両方とも雨の予報なら、両方に備える一言", () => {
    const a = adviseOuting(makeSlot(jst(2, 9), { popPercent: 60 }), makeSlot(jst(2, 18), { popPercent: 70 }));
    expect(a.headline).toBe("行きも帰りも、雨に備えておくとよさそうです");
  });

  it("気温差が大きいときは服装のコメントを出す", () => {
    const a = adviseOuting(makeSlot(jst(2, 9), { temp: 5 }), makeSlot(jst(2, 18), { temp: 5 + T.outingTempDiff }));
    expect(a.comments.map((c) => c.id)).toContain("temp-diff");
  });

  it("目立つ違いがなければ、注意点なしの一言", () => {
    const a = adviseOuting(makeSlot(jst(2, 9)), makeSlot(jst(2, 18)));
    expect(a.headline).toBe("行きと帰りの予報では、目立つ注意点は見つかりませんでした");
  });

  it("どちらかのデータがなければコメントを作らない", () => {
    expect(adviseOuting(makeSlot(jst(2, 9)), null).insufficient).toBe(true);
  });

  it("雷はどちらの時間帯かを一言で伝える", () => {
    expect(adviseOuting(makeSlot(jst(2, 9)), makeSlot(jst(2, 18), { condition: THUNDER })).headline).toBe(
      "帰りの時間帯は、雷を伴う予報です",
    );
  });
});
