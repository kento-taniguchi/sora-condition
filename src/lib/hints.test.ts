import { describe, expect, it } from "vitest";
import { getActivityHints } from "./hints";
import type { ForecastSlot } from "./types";

function slot(overrides: Partial<ForecastSlot> = {}): ForecastSlot {
  return {
    dt: 0,
    temp: 18,
    humidity: 50,
    popPercent: 0,
    rainMm: null,
    snowMm: null,
    windSpeed: 2,
    windDeg: 0,
    condition: { id: 800, main: "Clear", description: "晴天" },
    ...overrides,
  };
}

const ids = (s: ForecastSlot) => getActivityHints(s).map((h) => h.id);

describe("getActivityHints（活動のヒント）", () => {
  it("穏やかな予報ではヒントを出さない", () => {
    expect(ids(slot())).toEqual([]);
  });
  it("降水確率50％以上で雨のヒント（可能性のヒントは重ねない）", () => {
    expect(ids(slot({ popPercent: 50 }))).toEqual(["rain-likely"]);
    expect(ids(slot({ popPercent: 49 }))).toEqual(["rain-possible"]);
    expect(ids(slot({ popPercent: 29 }))).toEqual([]);
  });
  it("降水量1mm以上なら降水確率が低くても雨のヒント", () => {
    expect(ids(slot({ popPercent: 10, rainMm: 1.2 }))).toEqual(["rain-likely"]);
  });
  it("気温28℃以上で暑さのヒント（蒸し暑さのヒントは重ねない）", () => {
    expect(ids(slot({ temp: 28, humidity: 80 }))).toEqual(["hot"]);
    expect(ids(slot({ temp: 26, humidity: 70 }))).toEqual(["humid"]);
    expect(ids(slot({ temp: 26, humidity: 60 }))).toEqual([]);
  });
  it("暑さのヒントは断定せず、WBGT の確認を促す", () => {
    const hot = getActivityHints(slot({ temp: 33 }))[0];
    expect(hot.message).toContain("暑さ指数（WBGT）");
    expect(hot.message).not.toMatch(/安全|ならない|練習可能/);
  });
  it("風速の段階でヒントを分ける", () => {
    expect(ids(slot({ windSpeed: 10 }))).toEqual(["wind-strong"]);
    expect(ids(slot({ windSpeed: 7 }))).toEqual(["wind-breezy"]);
    expect(ids(slot({ windSpeed: 6.9 }))).toEqual([]);
  });
  it("雷・雪・低温を判定する", () => {
    expect(ids(slot({ condition: { id: 211, main: "Thunderstorm", description: "雷雨" } }))).toContain("thunder");
    expect(ids(slot({ condition: { id: 601, main: "Snow", description: "雪" }, temp: 0 }))).toEqual(["snow", "cold"]);
  });
  it("データなし（null）の項目では判定しない", () => {
    expect(ids(slot({ temp: null, humidity: null, popPercent: null, windSpeed: null }))).toEqual([]);
  });
  it("複数の条件に当てはまれば、まとめて表示する", () => {
    expect(ids(slot({ popPercent: 80, windSpeed: 12, temp: 29 }))).toEqual(["rain-likely", "hot", "wind-strong"]);
  });
});
