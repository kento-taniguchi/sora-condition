"use client";

// アプリ全体をまとめる部品。地点を選ぶ → 天気を取得 → 日付と時間帯を選ぶ、の流れを管理する。

import { useEffect, useMemo, useState } from "react";
import { ClientApiError, fetchWeather } from "@/lib/client-api";
import { placeId } from "@/lib/favorites";
import {
  deviceUtcOffsetSeconds,
  formatDateKey,
  formatLocalDateTime,
  formatUtcOffset,
  formatValue,
  groupForecastByLocalDate,
  SLOTS_PER_FULL_DAY,
  toLocalDateKey,
} from "@/lib/forecast";
import { partialWarning, type ClientErrorCode } from "@/lib/messages";
import type { Place, WeatherResponse } from "@/lib/types";
import { useFavorites } from "@/lib/useFavorites";
import { CurrentWeatherCard } from "./CurrentWeatherCard";
import { FavoritesBar } from "./FavoritesBar";
import { ForecastCalendar } from "./ForecastCalendar";
import { ForecastChart } from "./ForecastChart";
import { PlacePicker } from "./PlacePicker";
import { SlotList } from "./SlotList";
import { ErrorPanel, LoadingPanel, MissingKeyPanel } from "./StatusPanels";

/** 初期表示の地点：福井市（福井市役所付近） */
export const FUKUI: Place = { name: "福井市", detail: "福井県・日本", lat: 36.064, lon: 136.22 };

/** 取得からこの時間（秒）がたったら「古いデータ」として更新を促す */
const STALE_AFTER_SECONDS = 30 * 60;

type Result =
  | { key: string; status: "success"; data: WeatherResponse }
  | { key: string; status: "error"; code: ClientErrorCode };

export function WeatherApp({ hasApiKey }: { hasApiKey: boolean }) {
  const [place, setPlace] = useState<Place>(FUKUI);
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedDt, setSelectedDt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [favNotice, setFavNotice] = useState<string | null>(null);
  const { favorites, add, remove } = useFavorites();

  const requestKey = `${place.lat},${place.lon}#${reloadCount}`;
  const loading = hasApiKey && result?.key !== requestKey;

  // 地点が変わったとき・再読み込みを押したときに天気を取得する
  useEffect(() => {
    if (!hasApiKey) return;
    let cancelled = false;
    fetchWeather(place.lat, place.lon, reloadCount > 0)
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, status: "success", data });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setResult({ key: requestKey, status: "error", code: err instanceof ClientApiError ? err.code : "UPSTREAM" });
      });
    return () => {
      cancelled = true;
    };
  }, [hasApiKey, place.lat, place.lon, reloadCount, requestKey]);

  // 1分ごとに「今」を更新（古いデータの判定と「今日」の表示に使う）
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const data = result?.key === requestKey && result.status === "success" ? result.data : null;
  const days = useMemo(() => (data?.forecast ? groupForecastByLocalDate(data.forecast) : []), [data]);
  const tz = data?.timezoneOffset ?? 0;

  // 選んだ日付がなくなった場合（地点を変えたときなど）は、予報の最初の日を選ぶ
  const activeDay = days.find((d) => d.dateKey === selectedDate) ?? days[0] ?? null;
  const activeDt =
    activeDay?.slots.find((s) => s.dt === selectedDt)?.dt ?? activeDay?.slots[0]?.dt ?? null;
  const todayKey = toLocalDateKey(now, tz);
  const deviceOffset = deviceUtcOffsetSeconds();
  const currentId = placeId(place);
  const isFavorite = favorites.some((f) => f.id === currentId);
  const nextSlot = data?.forecast?.slots.find((s) => s.dt + 3 * 3600 > now) ?? data?.forecast?.slots[0] ?? null;

  function selectPlace(next: Place) {
    setPlace(next);
    setSelectedDate(null);
    setSelectedDt(null);
    setReloadCount(0);
    setFavNotice(null);
  }

  function toggleFavorite() {
    if (isFavorite) {
      remove(currentId);
      setFavNotice(`${place.name}をお気に入りから削除しました。`);
    } else {
      const ok = add(place);
      setFavNotice(
        ok
          ? `${place.name}をお気に入りに追加しました。`
          : "このブラウザでは保存できませんでした（プライベートブラウズなどでは保存できない場合があります）。",
      );
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
      <header className="pt-6 pb-4 sm:pt-10">
        <p className="text-sm font-bold tracking-wider text-brand-600">屋外活動のための天気予報</p>
        <h1 className="mt-1 text-3xl font-bold text-brand-800 sm:text-4xl">
          そら<span className="text-brand-500">コンディション</span>
        </h1>
        <p className="mt-2 text-sm text-muted">
          場所と日時を選んで、練習や屋外活動の前に天気・雨・気温・風の予報を確認しましょう。
        </p>
      </header>

      <main className="space-y-8">
        {/* 1. 地点を選ぶ */}
        <section aria-labelledby="place-title" className="space-y-5 rounded-2xl border border-slate-200 p-4 sm:p-5">
          <h2 id="place-title" className="text-lg font-bold">
            地点を選ぶ
          </h2>
          <PlacePicker disabled={!hasApiKey} onSelect={selectPlace} />
          <FavoritesBar
            favorites={favorites}
            currentId={currentId}
            disabled={!hasApiKey}
            onSelect={selectPlace}
            onRemove={(id) => {
              remove(id);
              setFavNotice("お気に入りから削除しました。");
            }}
          />
        </section>

        {/* 選択中の地点 */}
        <section aria-labelledby="place-name" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-muted">表示中の地点</p>
              <h2 id="place-name" className="text-2xl font-bold">
                {place.name}
              </h2>
              {place.detail ? <p className="text-sm text-muted">{place.detail}</p> : null}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={toggleFavorite}
                aria-pressed={isFavorite}
                className="min-h-11 rounded-xl border border-brand-200 px-3 text-sm font-bold text-brand-800 hover:bg-brand-50"
              >
                {isFavorite ? "★ お気に入り登録済み" : "☆ お気に入りに追加"}
              </button>
              {hasApiKey ? (
                <button
                  type="button"
                  onClick={() => setReloadCount((c) => c + 1)}
                  disabled={loading}
                  className="min-h-11 rounded-xl border border-brand-200 px-3 text-sm font-bold text-brand-800 hover:bg-brand-50 disabled:text-slate-400"
                >
                  {loading ? "更新中…" : "↻ 更新"}
                </button>
              ) : null}
            </div>
          </div>
          <p aria-live="polite" className="min-h-5 text-sm text-brand-800">
            {favNotice}
          </p>

          {!hasApiKey ? <MissingKeyPanel /> : null}
          {loading ? <LoadingPanel /> : null}
          {!loading && result?.status === "error" ? (
            <ErrorPanel code={result.code} onRetry={() => setReloadCount((c) => c + 1)} />
          ) : null}

          {!loading && data ? (
            <>
              <TimeInfo
                fetchedAt={data.fetchedAt}
                now={now}
                tz={tz}
                deviceOffset={deviceOffset}
                onRefresh={() => setReloadCount((c) => c + 1)}
              />
              {data.warnings.length > 0 ? (
                <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                  <p className="font-bold">一部のデータを取得できませんでした</p>
                  <p className="mt-1">
                    {!data.current ? partialWarning("current") : null}
                    {!data.forecast ? partialWarning("forecast") : null}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReloadCount((c) => c + 1)}
                    className="mt-2 min-h-11 font-bold text-amber-950 underline"
                  >
                    もう一度読み込む
                  </button>
                </div>
              ) : null}

              {data.current ? (
                <CurrentWeatherCard current={data.current} timezoneOffset={tz} nextSlot={nextSlot} />
              ) : null}
            </>
          ) : null}
        </section>

        {/* 2. 予報 */}
        {!loading && data?.forecast && activeDay ? (
          <section aria-labelledby="forecast-title" className="space-y-5">
            <div>
              <h2 id="forecast-title" className="text-lg font-bold">
                日付を選んで予報を見る
              </h2>
              <p className="text-sm text-muted">
                5日間・3時間ごとの予報です。日付と時刻は{place.name}の現地時刻（{formatUtcOffset(tz)}）で表示しています。
              </p>
            </div>

            <ForecastCalendar
              availableDates={days.map((d) => d.dateKey)}
              selectedDate={activeDay.dateKey}
              todayKey={todayKey}
              partialDates={new Set(days.filter((d) => d.isPartial).map((d) => d.dateKey))}
              onSelect={(key) => {
                setSelectedDate(key);
                setSelectedDt(null);
              }}
            />

            <div className="rounded-2xl bg-brand-50 p-5" aria-live="polite">
              <p className="text-xs font-bold text-brand-700">選択中の日付</p>
              <p className="text-3xl font-bold text-brand-800 tabular-nums">
                {formatDateKey(activeDay.dateKey)}
                {activeDay.dateKey === todayKey ? <span className="ml-2 text-base">今日</span> : null}
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white p-2">
                  <dt className="text-xs text-muted">最高（参考）</dt>
                  <dd className="text-xl font-bold tabular-nums text-orange-800">
                    {formatValue(activeDay.maxTemp, "℃")}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-2">
                  <dt className="text-xs text-muted">最低（参考）</dt>
                  <dd className="text-xl font-bold tabular-nums text-brand-800">
                    {formatValue(activeDay.minTemp, "℃")}
                  </dd>
                </div>
                <div className="rounded-xl bg-white p-2">
                  <dt className="text-xs text-muted">降水確率の最大</dt>
                  <dd className="text-xl font-bold tabular-nums text-brand-800">
                    {formatValue(activeDay.maxPopPercent, "%")}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-muted">
                最高・最低気温と降水確率の最大は、この日の3時間ごとの予報値から求めた参考値です（1日全体の公式な予報値ではありません）。
              </p>
              {activeDay.isPartial ? (
                <p className="mt-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-amber-900">
                  この日は一部の時間帯のみ予報があります（{activeDay.slots.length}件／{SLOTS_PER_FULL_DAY}件）。
                  参考値はその時間帯だけから求めています。
                </p>
              ) : null}
            </div>

            <ForecastChart slots={activeDay.slots} timezoneOffset={tz} selectedDt={activeDt} />
            <SlotList slots={activeDay.slots} timezoneOffset={tz} selectedDt={activeDt} onSelect={setSelectedDt} />
          </section>
        ) : null}
      </main>

      <footer className="mt-12 space-y-3 border-t border-slate-200 pt-6 text-xs text-muted">
        <p>
          降水確率は「その時刻から3時間のあいだ」の予報値で、1日全体の降水確率ではありません。予報は約5日先まで・3時間ごとです。
        </p>
        <p>
          活動のヒントは予報値をもとにした簡易的な目安です。実際の活動前には、
          <a href="https://www.jma.go.jp/" target="_blank" rel="noopener noreferrer" className="font-bold text-brand-700 underline">
            気象庁
          </a>
          などの公式の気象情報や警報・注意報も確認してください。
        </p>
        <p>
          Weather data ©{" "}
          <a
            href="https://openweathermap.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-brand-700 underline"
          >
            OpenWeather
          </a>
          （
          <a
            href="https://opendatacommons.org/licenses/odbl/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            ODbL
          </a>
          ）
        </p>
      </footer>
    </div>
  );
}

function TimeInfo({
  fetchedAt,
  now,
  tz,
  deviceOffset,
  onRefresh,
}: {
  fetchedAt: number;
  now: number;
  tz: number;
  deviceOffset: number;
  onRefresh: () => void;
}) {
  const stale = now - fetchedAt > STALE_AFTER_SECONDS;
  return (
    <div className="space-y-1 text-xs text-muted">
      <p>
        データの取得時刻：{formatLocalDateTime(fetchedAt, tz)}（現地時刻）
        <span className="ml-1">※同じ地点は最大10分間、前回取得したデータを表示します。</span>
      </p>
      {tz !== deviceOffset ? (
        <p className="font-medium text-amber-900">
          この地点の時刻（{formatUtcOffset(tz)}）は、お使いの端末の時刻（{formatUtcOffset(deviceOffset)}
          ）と異なります。表示はすべて地点の現地時刻です。
        </p>
      ) : null}
      {stale ? (
        <p role="status" className="font-medium text-amber-900">
          最後の取得から30分以上たっています。
          <button type="button" onClick={onRefresh} className="ml-1 min-h-11 font-bold underline">
            最新の情報に更新する
          </button>
        </p>
      ) : null}
    </div>
  );
}
