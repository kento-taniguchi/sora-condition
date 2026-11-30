// 「いまの天気（観測値）」を表示するカード。予報と混同しないよう、見出しと色を分けている。

import { formatLocalDateTime, formatLocalTime, formatValue, weatherEmoji, windDirectionLabel } from "@/lib/forecast";
import type { CurrentWeather, ForecastSlot } from "@/lib/types";

type Props = {
  current: CurrentWeather;
  timezoneOffset: number;
  /** 直近の3時間ごとの予報（降水確率を添えるため）。なければ null */
  nextSlot: ForecastSlot | null;
};

export function CurrentWeatherCard({ current, timezoneOffset, nextSlot }: Props) {
  const dir = windDirectionLabel(current.windDeg);
  return (
    <section
      aria-labelledby="current-title"
      className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="current-title" className="text-base font-bold">
          いまの天気<span className="ml-1 text-sm font-normal opacity-90">（観測値）</span>
        </h2>
        <p className="text-sm opacity-90">
          観測：{current.observedAt !== null ? formatLocalDateTime(current.observedAt, timezoneOffset) : "データなし"}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-4">
        <span aria-hidden="true" className="text-5xl leading-none">
          {weatherEmoji(current.condition)}
        </span>
        <div>
          <p className="text-5xl font-bold tabular-nums leading-none">
            {current.temp !== null ? `${current.temp.toFixed(1)}` : "--"}
            <span className="text-2xl font-medium">℃</span>
          </p>
          <p className="mt-2 text-lg font-medium">{current.condition.description ?? "天気：データなし"}</p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-white/15 p-3">
          <dt className="opacity-90">湿度</dt>
          <dd className="text-xl font-bold tabular-nums">{formatValue(current.humidity, "%")}</dd>
        </div>
        <div className="rounded-xl bg-white/15 p-3">
          <dt className="opacity-90">風速{dir ? `（${dir}の風）` : ""}</dt>
          <dd className="text-xl font-bold tabular-nums">{formatValue(current.windSpeed, " m/s", 1)}</dd>
        </div>
        <div className="col-span-2 rounded-xl bg-white/15 p-3">
          <dt className="opacity-90">
            降水確率
            {nextSlot
              ? `（直近の予報：${formatLocalTime(nextSlot.dt, timezoneOffset)}〜の3時間）`
              : "（直近の予報）"}
          </dt>
          <dd className="text-xl font-bold tabular-nums">{formatValue(nextSlot?.popPercent ?? null, "%")}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs opacity-90">
        気温・天気・湿度・風速は観測値です。降水確率は観測できないため、直近の3時間ごとの予報値を表示しています。
      </p>
    </section>
  );
}
