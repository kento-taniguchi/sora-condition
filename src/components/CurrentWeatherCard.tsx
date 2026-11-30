// 「いまの天気（観測値）」を表示するカード。予報と混同しないよう、見出しと色を分けている。

import { formatLocalDateTime, formatLocalTime, formatValue, weatherEmoji } from "@/lib/forecast";
import type { CurrentWeather, ForecastSlot } from "@/lib/types";

type Props = {
  current: CurrentWeather;
  timezoneOffset: number;
  /** 直近の予報（降水確率を添えるため）。なければ null */
  nextSlot: ForecastSlot | null;
};

export function CurrentWeatherCard({ current, timezoneOffset, nextSlot }: Props) {
  return (
    <section aria-labelledby="current-title" className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 id="current-title" className="text-sm font-bold">
          いまの天気<span className="ml-1 font-normal text-muted">（観測値）</span>
        </h3>
        <p className="text-xs text-muted">
          観測：{current.observedAt !== null ? formatLocalDateTime(current.observedAt, timezoneOffset) : "データなし"}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="flex items-center gap-2">
          <span aria-hidden="true" className="text-3xl leading-none">
            {weatherEmoji(current.condition)}
          </span>
          <span className="text-3xl font-bold tabular-nums">
            {current.temp !== null ? current.temp.toFixed(1) : "--"}
            <span className="text-base font-medium">℃</span>
          </span>
          <span className="font-medium">{current.condition.description ?? "天気：データなし"}</span>
        </p>
      </div>
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <div className="flex gap-1">
          <dt className="text-muted">湿度</dt>
          <dd className="font-bold tabular-nums">{formatValue(current.humidity, "%")}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted">風速</dt>
          <dd className="font-bold tabular-nums">{formatValue(current.windSpeed, "m/s", 1)}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted">
            降水確率（{nextSlot ? `${formatLocalTime(nextSlot.dt, timezoneOffset)}の予報値` : "予報値"}）
          </dt>
          <dd className="font-bold tabular-nums">{formatValue(nextSlot?.popPercent ?? null, "%")}</dd>
        </div>
      </dl>
      <p className="mt-1 text-xs text-muted">降水確率は観測できないため、いちばん近い時刻の予報値を表示しています。</p>
    </section>
  );
}
