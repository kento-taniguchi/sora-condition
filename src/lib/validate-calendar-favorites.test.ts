import { describe, expect, it } from "vitest";
import { buildRangeWeeks, moveSelection, rangeLabel } from "./calendar";
import { addFavorite, MAX_FAVORITES, parseFavorites, removeFavorite } from "./favorites";
import { parseCoords, validateCityQuery } from "./validate";

describe("validateCityQuery（都市名の入力チェック）", () => {
  it("前後の空白（全角を含む）を取り除く", () => {
    expect(validateCityQuery("　福井市 ")).toEqual({ ok: true, value: "福井市" });
    expect(validateCityQuery("New   York")).toEqual({ ok: true, value: "New York" });
  });
  it("空欄・空白だけはエラー", () => {
    expect(validateCityQuery("").ok).toBe(false);
    expect(validateCityQuery("   　").ok).toBe(false);
    expect(validateCityQuery(undefined).ok).toBe(false);
  });
  it("長すぎる入力・記号・数字だけはエラー", () => {
    expect(validateCityQuery("あ".repeat(61)).ok).toBe(false);
    expect(validateCityQuery("<script>").ok).toBe(false);
    expect(validateCityQuery("12345").ok).toBe(false);
  });
  it("国の記号付きや英字の都市名は通す", () => {
    expect(validateCityQuery("Paris, FR").ok).toBe(true);
    expect(validateCityQuery("St. John's").ok).toBe(true);
  });
});

describe("parseCoords（緯度・経度のチェック）", () => {
  it("文字列の数値を読み取り、小数点以下3桁に丸める", () => {
    expect(parseCoords("36.064123", "136.219876")).toEqual({ ok: true, lat: 36.064, lon: 136.22 });
  });
  it("範囲外・数値以外・空欄は不正", () => {
    expect(parseCoords("91", "0").ok).toBe(false);
    expect(parseCoords("0", "-181").ok).toBe(false);
    expect(parseCoords("abc", "1").ok).toBe(false);
    expect(parseCoords(null, null).ok).toBe(false);
    expect(parseCoords("", "").ok).toBe(false);
  });
});

describe("カレンダー", () => {
  it("予報期間を含む週だけを、日曜はじまりで並べる（月をまたいでも1つの表）", () => {
    const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
    const weeks = buildRangeWeeks(days);
    expect(weeks).toHaveLength(1);
    expect(weeks[0][0]).toEqual({ dateKey: "2026-11-29", month: 11, day: 29 });
    expect(weeks[0][6].dateKey).toBe("2026-12-05");
    expect(buildRangeWeeks(["2026-12-04", "2026-12-08"])).toHaveLength(2);
    expect(buildRangeWeeks([])).toEqual([]);
  });
  it("見出しに期間の年月を表示する", () => {
    expect(rangeLabel(["2026-12-01", "2026-11-30"])).toBe("2026年11月〜12月");
    expect(rangeLabel(["2026-12-01", "2026-12-05"])).toBe("2026年12月");
    expect(rangeLabel(["2026-12-30", "2027-01-03"])).toBe("2026年12月〜2027年1月");
  });
  it("矢印キーで予報のある日だけに移動する", () => {
    const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
    expect(moveSelection(days, "2026-12-01", "ArrowRight")).toBe("2026-12-02");
    expect(moveSelection(days, "2026-11-30", "ArrowLeft")).toBeNull();
    expect(moveSelection(days, "2026-12-04", "ArrowRight")).toBeNull();
    expect(moveSelection(days, "2026-11-30", "ArrowDown")).toBeNull();
    expect(moveSelection(days, "2026-12-02", "End")).toBe("2026-12-04");
    expect(moveSelection(days, "2026-12-02", "Enter")).toBeNull();
  });
});

describe("お気に入り", () => {
  const fukui = { name: "福井市", detail: "福井県・日本", lat: 36.064, lon: 136.22 };
  it("追加・重複防止・削除ができる", () => {
    const one = addFavorite([], fukui);
    expect(one).toHaveLength(1);
    expect(addFavorite(one, fukui)).toHaveLength(1);
    expect(removeFavorite(one, one[0].id)).toEqual([]);
  });
  it("上限を超えたら古いものから外す", () => {
    let list = parseFavorites(null);
    for (let i = 0; i < MAX_FAVORITES + 2; i++) list = addFavorite(list, { ...fukui, name: `地点${i}`, lat: i });
    expect(list).toHaveLength(MAX_FAVORITES);
    expect(list[0].name).toBe("地点2");
  });
  it("保存データが壊れていても空の一覧として扱う", () => {
    expect(parseFavorites("{壊れた")).toEqual([]);
    expect(parseFavorites('{"a":1}')).toEqual([]);
    expect(parseFavorites('[{"name":"x","lat":"1","lon":2},{"name":"ok","lat":1,"lon":2}]')).toHaveLength(1);
    expect(parseFavorites('[{"name":"x","lat":100,"lon":2}]')).toEqual([]);
  });
});
