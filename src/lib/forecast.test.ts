import { describe, expect, it } from "vitest";
import {
  formatDateKey,
  formatLocalTime,
  formatUtcOffset,
  groupForecastByLocalDate,
  normalizeCurrent,
  normalizeForecast,
  popToPercent,
  toLocalDateKey,
  windDirectionLabel,
} from "./forecast";

const JST = 9 * 3600;
/** 2026-12-01 00:00:00 UTC（日本時間では 2026-12-01 09:00） */
const BASE = Date.UTC(2026, 11, 1, 0, 0, 0) / 1000;

function rawItem(dt: number, extra: Record<string, unknown> = {}) {
  return {
    dt,
    main: { temp: 10, humidity: 60 },
    weather: [{ id: 800, main: "Clear", description: "晴天" }],
    wind: { speed: 3.2, deg: 90 },
    pop: 0.2,
    ...extra,
  };
}

describe("popToPercent（降水確率の変換）", () => {
  it("0〜1 の値を 0〜100％ に変換する", () => {
    expect(popToPercent(0)).toBe(0);
    expect(popToPercent(0.2)).toBe(20);
    expect(popToPercent(0.57)).toBe(57);
    expect(popToPercent(1)).toBe(100);
  });
  it("小数の誤差があっても整数に丸める", () => {
    expect(popToPercent(0.29)).toBe(29);
    expect(popToPercent(0.075)).toBe(8);
  });
  it("範囲外の値は 0〜100 に収める", () => {
    expect(popToPercent(-0.1)).toBe(0);
    expect(popToPercent(1.5)).toBe(100);
  });
  it("数値でない値はデータなし（null）にする", () => {
    expect(popToPercent(undefined)).toBeNull();
    expect(popToPercent("0.5")).toBeNull();
    expect(popToPercent(NaN)).toBeNull();
  });
});

describe("現地時刻の計算", () => {
  it("日本時間（UTC+9）で日付と時刻を求める", () => {
    // UTC 15:00 は日本時間の翌日 0:00
    const dt = Date.UTC(2026, 11, 1, 15, 0, 0) / 1000;
    expect(toLocalDateKey(dt, JST)).toBe("2026-12-02");
    expect(formatLocalTime(dt, JST)).toBe("00:00");
  });
  it("マイナスの時差（ニューヨーク UTC-5）でも正しく求める", () => {
    const dt = Date.UTC(2026, 11, 1, 3, 0, 0) / 1000;
    expect(toLocalDateKey(dt, -5 * 3600)).toBe("2026-11-30");
    expect(formatLocalTime(dt, -5 * 3600)).toBe("22:00");
  });
  it("30分単位の時差（インド UTC+5:30）にも対応する", () => {
    const dt = Date.UTC(2026, 11, 1, 0, 0, 0) / 1000;
    expect(formatLocalTime(dt, 19800)).toBe("05:30");
    expect(formatUtcOffset(19800)).toBe("UTC+5:30");
    expect(formatUtcOffset(JST)).toBe("UTC+9");
    expect(formatUtcOffset(-5 * 3600)).toBe("UTC-5");
  });
  it("日付を曜日つきで表示する", () => {
    expect(formatDateKey("2026-12-01")).toBe("12月1日（火）");
    expect(formatDateKey("2026-11-29")).toBe("11月29日（日）");
  });
});

describe("normalizeForecast（予報データの整形）", () => {
  it("必要な項目を取り出し、降水確率を％にする", () => {
    const f = normalizeForecast({ city: { timezone: JST }, list: [rawItem(BASE, { rain: { "3h": 1.25 } })] });
    expect(f).not.toBeNull();
    expect(f!.timezoneOffset).toBe(JST);
    expect(f!.slots[0]).toMatchObject({
      dt: BASE,
      temp: 10,
      humidity: 60,
      popPercent: 20,
      rainMm: 1.25,
      snowMm: null,
      windSpeed: 3.2,
      condition: { id: 800, description: "晴天" },
    });
  });
  it("欠けた項目は null（データなし）にし、時刻のない行は捨てる", () => {
    const f = normalizeForecast({
      city: {},
      list: [{ dt: BASE }, { main: { temp: 1 } }, "壊れたデータ", null],
    });
    expect(f!.timezoneOffset).toBe(0);
    expect(f!.slots).toHaveLength(1);
    expect(f!.slots[0]).toMatchObject({
      temp: null,
      humidity: null,
      popPercent: null,
      windSpeed: null,
      condition: { id: null, main: null, description: null },
    });
  });
  it("想定外の形なら null を返す（アプリを止めない）", () => {
    expect(normalizeForecast(null)).toBeNull();
    expect(normalizeForecast({ list: "x" })).toBeNull();
    expect(normalizeForecast([])).toBeNull();
  });
  it("時刻の順に並べ替える", () => {
    const f = normalizeForecast({ city: { timezone: 0 }, list: [rawItem(BASE + 3600), rawItem(BASE)] });
    expect(f!.slots.map((s) => s.dt)).toEqual([BASE, BASE + 3600]);
  });
});

describe("normalizeCurrent（現在の天気の整形）", () => {
  it("観測時刻・気温・湿度・風速・天気を取り出す", () => {
    const c = normalizeCurrent({
      dt: BASE,
      timezone: JST,
      name: "Fukui",
      main: { temp: 8.4, humidity: 71 },
      wind: { speed: 2.1, deg: 200 },
      weather: [{ id: 500, main: "Rain", description: "小雨" }],
    });
    expect(c!.timezoneOffset).toBe(JST);
    expect(c!.current).toMatchObject({ observedAt: BASE, temp: 8.4, humidity: 71, windSpeed: 2.1 });
    expect(c!.current.condition.description).toBe("小雨");
  });
  it("想定外の形でも壊れない", () => {
    expect(normalizeCurrent("x")).toBeNull();
    expect(normalizeCurrent({})!.current.temp).toBeNull();
  });
});

describe("groupForecastByLocalDate（日付ごとのまとめ）", () => {
  // 日本時間 2026-12-01 09:00 から 3時間ごとに 40件（5日分）
  const list = Array.from({ length: 40 }, (_, i) =>
    rawItem(BASE + i * 3 * 3600, { main: { temp: i, humidity: 50 }, pop: (i % 5) / 10 }),
  );
  const days = groupForecastByLocalDate(normalizeForecast({ city: { timezone: JST }, list })!);

  it("地点の現地日付でまとめる", () => {
    expect(days.map((d) => d.dateKey)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });
  it("一部の時間帯だけの日を見分ける", () => {
    // 12/1 は 09:00〜21:00 の 5件、12/6 は 00:00〜06:00 の 3件
    expect(days[0].slots).toHaveLength(5);
    expect(days[0].isPartial).toBe(true);
    expect(days[1].slots).toHaveLength(8);
    expect(days[1].isPartial).toBe(false);
    expect(days[5].slots).toHaveLength(3);
    expect(days[5].isPartial).toBe(true);
  });
  it("参考の最高・最低気温と降水確率の最大を、その日の値から求める", () => {
    expect(days[0].minTemp).toBe(0);
    expect(days[0].maxTemp).toBe(4);
    expect(days[0].maxPopPercent).toBe(40);
  });
  it("同じデータでも、地点の時差が違えば日付の分かれ方が変わる", () => {
    const utcDays = groupForecastByLocalDate(normalizeForecast({ city: { timezone: 0 }, list })!);
    expect(utcDays[0].dateKey).toBe("2026-12-01");
    expect(utcDays[0].slots).toHaveLength(8);
    const nyDays = groupForecastByLocalDate(normalizeForecast({ city: { timezone: -5 * 3600 }, list })!);
    expect(nyDays[0].dateKey).toBe("2026-11-30");
  });
  it("気温がすべて欠けている日は最高・最低を null にする", () => {
    const d = groupForecastByLocalDate(normalizeForecast({ city: { timezone: 0 }, list: [{ dt: BASE }] })!);
    expect(d[0].maxTemp).toBeNull();
    expect(d[0].minTemp).toBeNull();
    expect(d[0].maxPopPercent).toBeNull();
  });
});

describe("windDirectionLabel（風向き）", () => {
  it("角度を8方位にする", () => {
    expect(windDirectionLabel(0)).toBe("北");
    expect(windDirectionLabel(44)).toBe("北東");
    expect(windDirectionLabel(180)).toBe("南");
    expect(windDirectionLabel(350)).toBe("北");
    expect(windDirectionLabel(-90)).toBe("西");
    expect(windDirectionLabel(null)).toBeNull();
  });
});
