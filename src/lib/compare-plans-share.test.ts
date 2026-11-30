import { describe, expect, it } from "vitest";
import { compareSlots, slotName } from "./compare";
import { addFavorite, parseFavorites } from "./favorites";
import { localHourOf, selectableSlots } from "./forecast";
import { addPlan, describePlanHours, MAX_PLANS, nearestSlot, parsePlans, removePlan } from "./plans";
import { buildShareText } from "./share";
import { JST, jst, makeSlot, NO_CONDITION, RAIN } from "./test-helpers";

describe("compareSlots（2つの時間帯の比較）", () => {
  const a = makeSlot(jst(2, 12), { popPercent: 20, temp: 15, windSpeed: 2 });
  const b = makeSlot(jst(2, 15), { popPercent: 60, temp: 12, windSpeed: 2.5, condition: RAIN });

  it("降水確率・気温・天気の違いを文章にする", () => {
    const r = compareSlots(a, b, "12時", "15時");
    const by = Object.fromEntries(r.rows.map((row) => [row.key, row]));
    expect(by.pop.sentence).toBe("15時の予報のほうが、12時より降水確率が高いです。");
    expect(by.temp.sentence).toBe("12時の予報のほうが、15時より気温が高いです。");
    expect(by.weather.sentence).toBe("12時は「晴天」、15時は「小雨」の予報です。");
    expect(by.wind.sentence).toBe("風速に大きな差はありません。");
    expect(by.pop.a).toBe("20%");
    expect(by.pop.b).toBe("60%");
  });

  it("同じ値なら「同じ」と表示する", () => {
    const r = compareSlots(a, makeSlot(jst(2, 15), { popPercent: 20, temp: 15, windSpeed: 2 }), "12時", "15時");
    expect(r.rows.find((x) => x.key === "pop")?.sentence).toBe("降水確率は同じ予報です。");
    expect(r.rows.find((x) => x.key === "weather")?.sentence).toBe("天気はどちらも「晴天」の予報です。");
  });

  it("データがない場合は比べられないと表示する", () => {
    const r = compareSlots(a, makeSlot(jst(2, 15), { popPercent: null, condition: NO_CONDITION }), "12時", "15時");
    expect(r.rows.find((x) => x.key === "pop")?.sentence).toContain("比べられません");
    expect(r.rows.find((x) => x.key === "pop")?.b).toBe("データなし");
    expect(r.rows.find((x) => x.key === "weather")?.sentence).toContain("比べられません");
  });

  it("同じ時刻どうしは sameSlot になる", () => {
    expect(compareSlots(a, a, "12時", "12時").sameSlot).toBe(true);
  });

  it("おすすめ・安全などの断定をしない", () => {
    const text = compareSlots(a, b, "12時", "15時").rows.map((r) => r.sentence).join("");
    expect(text).not.toMatch(/おすすめ|安全|絶対/);
  });

  it("名前は地点の現地時刻で作り、別の日なら日付を付ける", () => {
    expect(slotName(a, b, JST)).toBe("12時");
    expect(slotName(makeSlot(jst(3, 12)), a, JST)).toBe("12月3日（木）12時");
    // UTC+5:30 の地点では 30分の時刻になる
    expect(slotName(a, b, 5.5 * 3600)).toBe("08:30");
  });
});

describe("selectableSlots・localHourOf（選べる予報時刻）", () => {
  it("予報時刻から3時間が過ぎた予報は選べない", () => {
    const slots = [makeSlot(jst(2, 6)), makeSlot(jst(2, 9)), makeSlot(jst(2, 12))];
    const now = jst(2, 10);
    expect(selectableSlots(slots, now).map((s) => s.dt)).toEqual([jst(2, 9), jst(2, 12)]);
    expect(selectableSlots(slots, jst(2, 9)).map((s) => s.dt)).toEqual([jst(2, 9), jst(2, 12)]);
  });
  it("地点の現地時刻で「何時か」を求める", () => {
    expect(localHourOf(jst(2, 15), JST)).toBe(15);
    expect(localHourOf(jst(2, 15), 0)).toBe(6);
    expect(localHourOf(jst(2, 15), 5.5 * 3600)).toBe(11.5);
  });
});

describe("plans（よく使う予定）", () => {
  const day = [9, 12, 15, 18, 21].map((h) => makeSlot(jst(2, h)));

  it("指定した時刻に最も近い予報時刻を選ぶ（同じ近さなら早い方）", () => {
    expect(nearestSlot(day, 8, JST)?.dt).toBe(jst(2, 9));
    expect(nearestSlot(day, 18, JST)?.dt).toBe(jst(2, 18));
    expect(nearestSlot(day, 13.5, JST)?.dt).toBe(jst(2, 12));
  });

  it("近い予報が2時間より離れていれば「予報データなし」（null）", () => {
    expect(nearestSlot(day, 6, JST)).toBeNull();
    expect(nearestSlot([], 9, JST)).toBeNull();
  });

  it("保存・削除・上限", () => {
    let list = addPlan([], { name: " 通勤 ", activity: "outing", hours: [8, 18] }, "a");
    expect(list[0]).toEqual({ id: "a", name: "通勤", activity: "outing", hours: [8, 18] });
    expect(describePlanHours(list[0], ["行き", "帰り"])).toBe("行き8時・帰り18時");
    expect(removePlan(list, "a")).toEqual([]);
    for (let i = 0; i < MAX_PLANS + 3; i++) list = addPlan(list, { name: `予定${i}`, activity: "walk", hours: [9] }, `id${i}`);
    expect(list).toHaveLength(MAX_PLANS);
  });

  it("保存データの再表示：壊れたデータや想定外の値は無視する", () => {
    const saved = JSON.stringify(addPlan([], { name: "朝の散歩", activity: "walk", hours: [7] }, "x"));
    expect(parsePlans(saved)).toEqual([{ id: "x", name: "朝の散歩", activity: "walk", hours: [7] }]);
    expect(parsePlans("{壊れた")).toEqual([]);
    expect(parsePlans(null)).toEqual([]);
    expect(
      parsePlans(
        JSON.stringify([
          { id: "1", name: "x", activity: "swim", hours: [9] },
          { id: "2", name: "x", activity: "walk", hours: [25] },
          { id: "3", name: "", activity: "walk", hours: [9] },
          { id: "4", name: "x", activity: "walk", hours: [9, 10, 11] },
        ]),
      ),
    ).toEqual([]);
  });
});

describe("favorites（名前付きのお気に入り）", () => {
  const fukui = { name: "福井市", detail: "福井県・日本", lat: 36.064, lon: 136.22 };
  it("名前を付けて保存でき、省略すると地点名になる", () => {
    expect(addFavorite([], fukui, " 自宅 ")[0].label).toBe("自宅");
    expect(addFavorite([], fukui)[0].label).toBe("福井市");
  });
  it("名前のない古い保存データも読み込める", () => {
    const old = JSON.stringify([{ name: "福井市", detail: "", lat: 36.064, lon: 136.22 }]);
    expect(parseFavorites(old)[0].label).toBe("福井市");
  });
});

describe("buildShareText（共有用の文章）", () => {
  const go = makeSlot(jst(2, 9), { popPercent: 10, temp: 8.4 });
  const back = makeSlot(jst(2, 18), { popPercent: 60, temp: 6, condition: RAIN });
  const text = buildShareText({
    placeName: "自宅（福井市）",
    activityLabel: "出かける",
    entries: [
      { label: "行き", slot: go },
      { label: "帰り", slot: back },
    ],
    tz: JST,
    fetchedAt: jst(2, 7),
  });

  it("地点・予報時刻・天気・気温・降水確率・取得時刻・注意を含む", () => {
    expect(text).toContain("【そら予定】自宅（福井市）の予報（出かける）");
    expect(text).toContain("行き：12月2日（水） 09:00の予報　晴天／気温 8℃／降水確率 10%");
    expect(text).toContain("帰り：12月2日（水） 18:00の予報　小雨／気温 6℃／降水確率 60%");
    expect(text).toContain("予報は変わることがあります");
    expect(text).toContain("データ取得：12月2日（水） 07:00（現地時刻）");
  });

  it("座標や APIキーにあたる情報を含まない", () => {
    expect(text).not.toMatch(/\d+\.\d{3}/); // 緯度・経度のような小数
    expect(text).not.toMatch(/appid|api.?key/i);
  });

  it("値がない場合は「データなし」と書く", () => {
    const t = buildShareText({
      placeName: "福井市",
      activityLabel: null,
      entries: [{ label: null, slot: makeSlot(jst(2, 9), { temp: null, popPercent: null, condition: NO_CONDITION }) }],
      tz: JST,
      fetchedAt: jst(2, 7),
    });
    expect(t).toContain("天気データなし／気温 データなし／降水確率 データなし");
  });
});
