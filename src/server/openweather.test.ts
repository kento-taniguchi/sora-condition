import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TtlCache } from "./cache";
import {
  clearCachesForTest,
  getWeather,
  mapUpstreamStatus,
  normalizeGeocode,
  searchCities,
  WeatherApiError,
} from "./openweather";

const FAKE_KEY = "test-key-should-never-leak-1234567890";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const forecastBody = {
  city: { timezone: 32400, name: "Fukui" },
  list: [{ dt: 1796000000, main: { temp: 10, humidity: 60 }, pop: 0.4, weather: [{ id: 500 }], wind: { speed: 3 } }],
};
const currentBody = { dt: 1795999000, timezone: 32400, name: "Fukui", main: { temp: 9, humidity: 70 } };

describe("OpenWeatherMap との連携（サーバー側）", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    clearCachesForTest();
    vi.stubEnv("OPENWEATHER_API_KEY", FAKE_KEY);
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  /** ログに出た文字にキーが含まれていないかを確認する */
  function expectNoKeyInLogs() {
    const logged = [...warn.mock.calls, ...error.mock.calls].flat().join(" ");
    expect(logged).not.toContain(FAKE_KEY);
    expect(logged).not.toContain("appid");
  }

  it("キーが未設定なら、外部に問い合わせずに MISSING_KEY を返す", async () => {
    vi.stubEnv("OPENWEATHER_API_KEY", "");
    const fetchMock = vi.fn();
    await expect(getWeather(36.064, 136.22, fetchMock)).rejects.toMatchObject({ code: "MISSING_KEY" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("現在の天気と予報をまとめて返し、結果にキーを含めない", async () => {
    const fetchMock = vi.fn(async (url: URL) =>
      jsonResponse(url.pathname.endsWith("/forecast") ? forecastBody : currentBody),
    );
    const data = await getWeather(36.064, 136.22, fetchMock as unknown as typeof fetch);
    expect(data.current?.temp).toBe(9);
    expect(data.forecast?.slots[0].popPercent).toBe(40);
    expect(data.timezoneOffset).toBe(32400);
    expect(data.warnings).toEqual([]);
    expect(JSON.stringify(data)).not.toContain(FAKE_KEY);
    // 外部へのリクエストには、キー・メートル単位・日本語の指定が付いている
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.searchParams.get("appid")).toBe(FAKE_KEY);
    expect(url.searchParams.get("units")).toBe("metric");
    expect(url.searchParams.get("lang")).toBe("ja");
  });

  it("同じ地点は記憶した結果を使い、外部に何度も問い合わせない", async () => {
    const fetchMock = vi.fn(async (url: URL) =>
      jsonResponse(url.pathname.endsWith("/forecast") ? forecastBody : currentBody),
    );
    await getWeather(36.064, 136.22, fetchMock as unknown as typeof fetch);
    await getWeather(36.064, 136.22, fetchMock as unknown as typeof fetch);
    expect(fetchMock).toHaveBeenCalledTimes(2); // 現在＋予報の1回分だけ
  });

  it("キーが無効（401）なら INVALID_KEY。ログにキーや URL を出さない", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ cod: 401, message: `Invalid API key ${FAKE_KEY}` }, 401));
    await expect(getWeather(1, 2, fetchMock as unknown as typeof fetch)).rejects.toMatchObject({
      code: "INVALID_KEY",
    });
    expectNoKeyInLogs();
  });

  it("利用制限（429）なら RATE_LIMIT", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, 429));
    await expect(getWeather(1, 2, fetchMock as unknown as typeof fetch)).rejects.toMatchObject({
      code: "RATE_LIMIT",
      status: 429,
    });
  });

  it("通信に失敗したら NETWORK。エラー文にキーを含めない", async () => {
    const fetchMock = vi.fn(async (url: URL) => {
      throw new Error(`connect failed ${url.toString()}`);
    });
    const err = await getWeather(1, 2, fetchMock as unknown as typeof fetch).catch((e) => e);
    expect(err).toBeInstanceOf(WeatherApiError);
    expect(err.code).toBe("NETWORK");
    expect(String(err.message)).not.toContain(FAKE_KEY);
    expectNoKeyInLogs();
  });

  it("予報だけ失敗した場合は、現在の天気と注意（warnings）を返す", async () => {
    const fetchMock = vi.fn(async (url: URL) =>
      url.pathname.endsWith("/forecast") ? jsonResponse({}, 500) : jsonResponse(currentBody),
    );
    const data = await getWeather(1, 2, fetchMock as unknown as typeof fetch);
    expect(data.current).not.toBeNull();
    expect(data.forecast).toBeNull();
    expect(data.warnings).toEqual(["UPSTREAM"]);
  });

  it("都市検索の結果を日本語名優先で整え、重複を除く", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        { name: "Fukui", local_names: { ja: "福井市" }, lat: 36.0652, lon: 136.2216, country: "JP", state: "Fukui Prefecture" },
        { name: "Fukui", local_names: { ja: "福井市" }, lat: 36.0653, lon: 136.2217, country: "JP", state: "Fukui Prefecture" },
        { name: "壊れた行" },
      ]),
    );
    const list = await searchCities("福井", fetchMock as unknown as typeof fetch);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("福井市");
    expect(list[0].detail).toBe("Fukui・Fukui Prefecture・日本");
  });

  it("HTTP ステータスをアプリのエラーに置き換える", () => {
    expect(mapUpstreamStatus(401).code).toBe("INVALID_KEY");
    expect(mapUpstreamStatus(404).code).toBe("NOT_FOUND");
    expect(mapUpstreamStatus(503).code).toBe("UPSTREAM");
    expect(normalizeGeocode("x")).toEqual([]);
  });
});

describe("TtlCache（記憶の仕組み）", () => {
  it("期限が切れたら消え、上限を超えたら古いものから捨てる", () => {
    let now = 0;
    const cache = new TtlCache<number>(1000, 2, () => now);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe(2);
    now = 1000;
    expect(cache.get("b")).toBeUndefined();
  });
});
