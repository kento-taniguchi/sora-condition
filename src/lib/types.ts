// 画面とサーバーの間でやりとりするデータの形（型）をまとめたファイル。
// OpenWeatherMap の生データではなく、アプリで使いやすく整えた形だけを定義する。

/** 天気の状態（文字の説明とアイコン用の情報） */
export type WeatherCondition = {
  /** OpenWeatherMap の天気ID（例：800 = 晴れ）。不明な場合は null */
  id: number | null;
  /** 大まかな分類（Clear / Rain など）。不明な場合は null */
  main: string | null;
  /** 日本語の説明（例：「晴天」）。不明な場合は null */
  description: string | null;
};

/** 現在の天気（観測値） */
export type CurrentWeather = {
  /** 観測時刻（UNIX秒・UTC） */
  observedAt: number | null;
  temp: number | null;
  humidity: number | null;
  windSpeed: number | null;
  windDeg: number | null;
  condition: WeatherCondition;
  /** API が返した地点名（参考） */
  stationName: string | null;
};

/** 3時間ごとの予報1件 */
export type ForecastSlot = {
  /** 予報対象時刻（UNIX秒・UTC） */
  dt: number;
  temp: number | null;
  humidity: number | null;
  /** 降水確率（0〜100％）。データがない場合は null */
  popPercent: number | null;
  /** 3時間の降水量（mm）。雨の予報がない場合は null */
  rainMm: number | null;
  /** 3時間の降雪量（mm）。雪の予報がない場合は null */
  snowMm: number | null;
  windSpeed: number | null;
  windDeg: number | null;
  condition: WeatherCondition;
};

/** 予報全体 */
export type Forecast = {
  /** 地点の UTC からのずれ（秒）。例：日本は 32400 */
  timezoneOffset: number;
  slots: ForecastSlot[];
};

/** 地点の情報 */
export type Place = {
  /** 画面に表示する名前（例：福井市） */
  name: string;
  /** 補足（例：福井県・日本） */
  detail: string;
  lat: number;
  lon: number;
};

/** 都市検索の候補 */
export type GeocodeCandidate = Place & {
  country: string | null;
  state: string | null;
};

/** /api/weather の成功時の返り値 */
export type WeatherResponse = {
  current: CurrentWeather | null;
  forecast: Forecast | null;
  /** 地点の UTC からのずれ（秒） */
  timezoneOffset: number;
  /** サーバーが OpenWeatherMap からデータを受け取った時刻（UNIX秒） */
  fetchedAt: number;
  /** 一部のデータが取れなかった場合の注意 */
  warnings: ApiErrorCode[];
};

export type ApiErrorCode =
  | "MISSING_KEY"
  | "INVALID_KEY"
  | "RATE_LIMIT"
  | "NOT_FOUND"
  | "BAD_REQUEST"
  | "UPSTREAM"
  | "NETWORK"
  | "INVALID_DATA";

export type ApiErrorBody = {
  error: { code: ApiErrorCode };
};
