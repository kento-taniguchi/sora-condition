"use client";

// アプリ全体をまとめる部品。
// 1. 場所を選ぶ → 2. やりたいことを選ぶ → 3. 日付と時間帯を選ぶ → 4. 予定に合わせた天気 → 5. 比べる
// の流れを、上から順に並べている。

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { adviseOuting, adviseSlot } from "@/lib/advice";
import { getActivity, type ActivityId } from "@/lib/activities";
import { ClientApiError, fetchWeather } from "@/lib/client-api";
import { addFavorite, FAVORITES_STORAGE_KEY, parseFavorites, placeId, removeFavorite, type FavoritePlace } from "@/lib/favorites";
import {
  deviceUtcOffsetSeconds,
  formatDateKey,
  formatLocalDateTime,
  formatLocalTime,
  formatUtcOffset,
  formatValue,
  groupForecastByLocalDate,
  localHourOf,
  selectableSlots,
  SLOTS_PER_FULL_DAY,
  toLocalDateKey,
} from "@/lib/forecast";
import { partialWarning, type ClientErrorCode } from "@/lib/messages";
import { addPlan, nearestSlot, newPlanId, parsePlans, PLANS_STORAGE_KEY, removePlan, type SavedPlan } from "@/lib/plans";
import { buildShareText } from "@/lib/share";
import type { ForecastSlot, Place, WeatherResponse } from "@/lib/types";
import { useStoredList } from "@/lib/useStoredList";
import { ActivityPicker } from "./ActivityPicker";
import { AdvicePanel } from "./AdvicePanel";
import { CompareTable } from "./CompareTable";
import { ComparePanel } from "./ComparePanel";
import { CurrentWeatherCard } from "./CurrentWeatherCard";
import { ForecastCalendar } from "./ForecastCalendar";
import { ForecastChart } from "./ForecastChart";
import { PlaceSection } from "./PlaceSection";
import { SavedPlanList, SavePlanForm } from "./SavedPlans";
import { ShareBox } from "./ShareBox";
import { SlotCard } from "./SlotCard";
import { SlotList } from "./SlotList";
import { ErrorPanel, LoadingPanel, MissingKeyPanel } from "./StatusPanels";
import { TimeChips } from "./TimeChips";

/** 初期表示の地点：福井市（福井市役所付近） */
export const FUKUI: Place = { name: "福井市", detail: "福井県・日本", lat: 36.064, lon: 136.22 };

/** 取得からこの時間（秒）がたったら「古いデータ」として更新を促す */
const STALE_AFTER_SECONDS = 30 * 60;

type Result =
  | { key: string; status: "success"; data: WeatherResponse }
  | { key: string; status: "error"; code: ClientErrorCode };

/** 利用者が選んだ時刻（現地時刻の「時」）。null は「やりたいことの初期値を使う」 */
type ChosenHours = [number | null, number | null];

export function WeatherApp({ hasApiKey }: { hasApiKey: boolean }) {
  const [place, setPlace] = useState<Place>(FUKUI);
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [activityId, setActivityId] = useState<ActivityId | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [chosenHours, setChosenHours] = useState<ChosenHours>([null, null]);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const favorites = useStoredList(FAVORITES_STORAGE_KEY, parseFavorites);
  const plans = useStoredList(PLANS_STORAGE_KEY, parsePlans);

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

  // 1分ごとに「今」を更新（過ぎた予報時刻を外す・古いデータの判定に使う）
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const reload = useCallback(() => setReloadCount((c) => c + 1), []);

  const data = result?.key === requestKey && result.status === "success" ? result.data : null;
  const tz = data?.timezoneOffset ?? 0;
  const activity = activityId ? getActivity(activityId) : null;

  // 予報を地点の現地日付ごとにまとめる。選べるのは、まだ過ぎていない予報時刻だけ
  const allDays = useMemo(() => (data?.forecast ? groupForecastByLocalDate(data.forecast) : []), [data]);
  const days = useMemo(
    () =>
      data?.forecast
        ? groupForecastByLocalDate({ timezoneOffset: data.forecast.timezoneOffset, slots: selectableSlots(data.forecast.slots, now) })
        : [],
    [data, now],
  );
  const activeDay = days.find((d) => d.dateKey === selectedDate) ?? days[0] ?? null;
  const fullDay = allDays.find((d) => d.dateKey === activeDay?.dateKey) ?? null;
  const todayKey = toLocalDateKey(now, tz);

  // 予定の時刻に対応する予報を決める
  const timeCount = activity?.twoTimes ? 2 : 1;
  const chosenSlots: (ForecastSlot | null)[] = [];
  for (let i = 0; i < timeCount; i++) {
    if (!activity || !activeDay) {
      chosenSlots.push(null);
      continue;
    }
    const hour = chosenHours[i];
    if (hour !== null) {
      // 利用者が選んだ時刻：近い予報がなければ「予報データなし」とする（無理に別の時刻を当てはめない）
      chosenSlots.push(nearestSlot(activeDay.slots, hour, tz));
    } else {
      const fallback = i === 0 ? activeDay.slots[0] : activeDay.slots[activeDay.slots.length - 1];
      chosenSlots.push(nearestSlot(activeDay.slots, activity.defaultHours[i], tz) ?? fallback ?? null);
    }
  }

  const advice = activity
    ? activity.twoTimes
      ? adviseOuting(chosenSlots[0], chosenSlots[1])
      : adviseSlot(activity.id, chosenSlots[0], activeDay?.slots ?? [], tz)
    : null;

  const currentId = placeId(place);
  const savedFavorite = favorites.items.find((f) => f.id === currentId);
  const displayName = savedFavorite && savedFavorite.label !== place.name ? `${savedFavorite.label}（${place.name}）` : place.name;
  const nearestNow = data?.forecast
    ? data.forecast.slots.reduce<ForecastSlot | null>(
        (best, s) => (best === null || Math.abs(s.dt - now) < Math.abs(best.dt - now) ? s : best),
        null,
      )
    : null;

  function selectPlace(next: Place) {
    setPlace(next);
    setSelectedDate(null);
    setReloadCount(0);
    setPlanNotice(null);
  }

  function selectActivity(id: ActivityId) {
    setActivityId(id);
    setChosenHours([null, null]);
    setPlanNotice(null);
  }

  function chooseTime(index: number, dt: number) {
    setChosenHours((prev) => {
      const next: ChosenHours = [...prev];
      next[index] = localHourOf(dt, tz);
      return next;
    });
    setPlanNotice(null);
  }

  function applyPlan(plan: SavedPlan) {
    const a = getActivity(plan.activity);
    setActivityId(plan.activity);
    setChosenHours([plan.hours[0] ?? null, plan.hours[1] ?? null]);
    const dateText = activeDay ? `${formatDateKey(activeDay.dateKey)}に当てはめました` : "予報を読み込むと当てはめます";
    setPlanNotice(`よく使う予定「${plan.name}」（${a.label}）を${dateText}。日付は下のカレンダーで変えられます。`);
  }

  function savePlan(name: string) {
    if (!activity) return;
    const hours = chosenSlots.slice(0, timeCount).map((s, i) => (s ? Math.floor(localHourOf(s.dt, tz)) : activity.defaultHours[i]));
    const ok = plans.update((list) => addPlan(list, { name, activity: activity.id, hours }, newPlanId()));
    setPlanNotice(
      ok
        ? `「${name}」をよく使う予定に保存しました。「2. やりたいことを選ぶ」から呼び出せます。`
        : "このブラウザでは保存できませんでした（プライベートブラウズなど、保存が使えない設定の可能性があります）。",
    );
  }

  const shareText =
    data && activity && chosenSlots.every((s) => s !== null)
      ? buildShareText({
          placeName: displayName,
          activityLabel: activity.id === "free" ? null : activity.label,
          entries: chosenSlots.map((slot, i) => ({
            label: activity.twoTimes ? activity.timeLabels[i] : null,
            slot: slot as ForecastSlot,
          })),
          tz,
          fetchedAt: data.fetchedAt,
        })
      : null;

  const rangeText =
    days.length > 0
      ? `${formatDateKey(days[0].dateKey)}〜${formatDateKey(days[days.length - 1].dateKey)}`
      : null;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
      <header className="pt-6 pb-5 sm:pt-10">
        <p className="text-sm font-bold text-brand-600">いつ出かける？ 何を持っていく？</p>
        <h1 className="mt-1 text-3xl font-bold text-brand-800 sm:text-4xl">そら予定</h1>
        <p className="mt-2 text-sm text-muted">
          場所・やりたいこと・日時を選ぶと、予定する時間の天気を短い言葉と数値で確認できます。会員登録は不要です。
        </p>
      </header>

      <main className="space-y-6">
        <Step n={1} title="場所を選ぶ">
          <PlaceSection
            place={place}
            currentId={currentId}
            favorites={favorites.items}
            disabled={!hasApiKey}
            onSelect={selectPlace}
            onAddFavorite={(label) => favorites.update((list) => addFavorite(list, place, label))}
            onRemoveFavorite={(f: FavoritePlace) => favorites.update((list) => removeFavorite(list, f.id))}
          />
          {!hasApiKey ? <MissingKeyPanel /> : null}
          {loading ? <LoadingPanel /> : null}
          {!loading && result?.status === "error" ? <ErrorPanel code={result.code} onRetry={reload} /> : null}
          {!loading && data ? (
            <>
              {data.warnings.length > 0 ? (
                <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                  <p className="font-bold">一部のデータを取得できませんでした</p>
                  <p className="mt-1">
                    {!data.current ? partialWarning("current") : null}
                    {!data.forecast ? partialWarning("forecast") : null}
                  </p>
                  <button type="button" onClick={reload} className="mt-1 min-h-11 font-bold underline">
                    もう一度読み込む
                  </button>
                </div>
              ) : null}
              {data.current ? <CurrentWeatherCard current={data.current} timezoneOffset={tz} nextSlot={nearestNow} /> : null}
            </>
          ) : null}
        </Step>

        <Step n={2} title="やりたいことを選ぶ">
          <ActivityPicker value={activityId} onChange={selectActivity} />
          <SavedPlanList
            plans={plans.items}
            onApply={applyPlan}
            onRemove={(p) => {
              const ok = plans.update((list) => removePlan(list, p.id));
              setPlanNotice(ok ? `よく使う予定「${p.name}」を削除しました。` : "このブラウザでは保存内容を更新できませんでした。");
            }}
          />
          <p aria-live="polite" className="text-sm text-brand-800">
            {planNotice}
          </p>
        </Step>

        {!activity ? (
          <p className="rounded-2xl border border-dashed border-brand-200 bg-brand-50 p-4 text-center text-sm text-brand-800">
            やりたいことを選ぶと、日付と時間帯を選べるようになります。
          </p>
        ) : null}

        {activity && !loading && data && !data.forecast ? (
          <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            予報データを取得できなかったため、日付と時間帯は選べません。「もう一度読み込む」を押してください。
          </p>
        ) : null}

        {activity && !loading && data?.forecast && days.length === 0 ? (
          <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            選べる予報がありません（予報の期間外です）。
            <button type="button" onClick={reload} className="ml-1 min-h-11 font-bold underline">
              最新の予報を読み込む
            </button>
          </p>
        ) : null}

        {activity && !loading && data?.forecast && activeDay ? (
          <>
            <Step n={3} title="日付と時間帯を選ぶ">
              <p className="text-sm text-muted">
                選べるのは予報がある <strong className="text-ink">{rangeText}</strong> です（約5日先まで・3時間ごと）。
                日付と時刻は{place.name}の現地時刻（{formatUtcOffset(tz)}）です。
              </p>
              <ForecastCalendar
                availableDates={days.map((d) => d.dateKey)}
                selectedDate={activeDay.dateKey}
                todayKey={todayKey}
                partialDates={new Set(days.filter((d) => d.isPartial).map((d) => d.dateKey))}
                onSelect={setSelectedDate}
              />
              {Array.from({ length: timeCount }, (_, i) => (
                <TimeChips
                  key={i}
                  label={`${activity.timeLabels[i]}（${formatDateKey(activeDay.dateKey)}）`}
                  slots={activeDay.slots}
                  selectedDt={chosenSlots[i]?.dt ?? null}
                  tz={tz}
                  now={now}
                  onSelect={(dt) => chooseTime(i, dt)}
                />
              ))}
              <p className="text-xs text-muted">
                時刻のボタンは、3時間ごとの予報の時刻です。選んだ時刻の予報値を表示します。すでに過ぎた時刻は選べません。
              </p>
            </Step>

            <Step n={4} title="予定に合わせた天気">
              {advice ? <AdvicePanel advice={advice} laundry={activity.id === "laundry"} /> : null}
              <div className={activity.twoTimes ? "grid gap-3 sm:grid-cols-2" : ""}>
                {chosenSlots.map((slot, i) => (
                  <div key={i} className="space-y-1">
                    <SlotCard
                      label={activity.twoTimes ? activity.timeLabels[i] : null}
                      slot={slot}
                      tz={tz}
                      emphasizeHumidity={activity.id === "laundry"}
                    />
                    <HourNote hour={chosenHours[i]} slot={slot} tz={tz} />
                  </div>
                ))}
              </div>
              {activity.twoTimes ? (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <h3 className="mb-2 font-bold">行きと帰りの比較</h3>
                  <CompareTable a={chosenSlots[0]} b={chosenSlots[1]} tz={tz} labels={["行き", "帰り"]} />
                </div>
              ) : null}
              <TimeInfo fetchedAt={data.fetchedAt} now={now} tz={tz} onRefresh={reload} />
            </Step>

            {!activity.twoTimes && chosenSlots[0] ? (
              <ComparePanel
                key={`${currentId}-${activeDay.dateKey}`}
                base={chosenSlots[0]}
                baseDateKey={activeDay.dateKey}
                days={days}
                tz={tz}
                now={now}
                todayKey={todayKey}
              />
            ) : null}

            <section aria-labelledby="share-title" className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-5">
              <h2 id="share-title" className="text-lg font-bold">
                共有・保存
              </h2>
              {shareText ? (
                <ShareBox text={shareText} />
              ) : (
                <p className="text-sm text-muted">予報データがない時刻を選んでいるため、共有用の文章は作れません。</p>
              )}
              <SavePlanForm
                activity={activity.id}
                hours={chosenSlots.map((s, i) => (s ? Math.floor(localHourOf(s.dt, tz)) : activity.defaultHours[i]))}
                onSave={savePlan}
              />
              <p className="text-xs text-muted">
                よく使う予定は、この端末のこのブラウザ内だけに保存されます（別の端末・ブラウザとは共有されません）。
              </p>
            </section>

            <details className="group rounded-2xl border border-slate-200 p-4 sm:p-5">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between text-lg font-bold">
                {formatDateKey(activeDay.dateKey)}の詳しい予報（3時間ごと）
                <span aria-hidden="true" className="text-brand-700 transition-transform group-open:rotate-180">
                  ▼
                </span>
              </summary>
              {fullDay ? (
                <div className="mt-4 space-y-4">
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-brand-50 p-2">
                      <dt className="text-xs text-muted">最高（参考）</dt>
                      <dd className="text-lg font-bold tabular-nums">{formatValue(fullDay.maxTemp, "℃", 1)}</dd>
                    </div>
                    <div className="rounded-xl bg-brand-50 p-2">
                      <dt className="text-xs text-muted">最低（参考）</dt>
                      <dd className="text-lg font-bold tabular-nums">{formatValue(fullDay.minTemp, "℃", 1)}</dd>
                    </div>
                    <div className="rounded-xl bg-brand-50 p-2">
                      <dt className="text-xs text-muted">降水確率の最大</dt>
                      <dd className="text-lg font-bold tabular-nums">{formatValue(fullDay.maxPopPercent, "%")}</dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted">
                    最高・最低気温と降水確率の最大は、この日の3時間ごとの予報値から求めた参考値です（1日全体の公式な予報値ではありません）。
                    {fullDay.isPartial
                      ? `この日は一部の時間帯のみ予報があります（${fullDay.slots.length}件／${SLOTS_PER_FULL_DAY}件）。参考値はその時間帯だけから求めています。`
                      : ""}
                  </p>
                  <ForecastChart
                    slots={fullDay.slots}
                    timezoneOffset={tz}
                    selectedDt={chosenSlots[0]?.dt ?? null}
                  />
                  <SlotList
                    slots={fullDay.slots}
                    timezoneOffset={tz}
                    highlightDts={chosenSlots.flatMap((s) => (s ? [s.dt] : []))}
                  />
                </div>
              ) : null}
            </details>
          </>
        ) : null}
      </main>

      <footer className="mt-12 space-y-3 border-t border-slate-200 pt-6 text-xs text-muted">
        <p>
          予報は約5日先まで・3時間ごとです。降水確率は3時間ごとの予報の値で、1日全体の降水確率ではありません。予報は変わることがあります。
        </p>
        <p>
          このアプリは防災情報（警報・注意報）のサービスではありません。最新の防災情報は
          <a
            href="https://www.jma.go.jp/bosai/warning/"
            target="_blank"
            rel="noopener noreferrer"
            className="mx-0.5 font-bold text-brand-700 underline"
          >
            気象庁の警報・注意報
          </a>
          で、暑さによる危険度は
          <a
            href="https://www.wbgt.env.go.jp/"
            target="_blank"
            rel="noopener noreferrer"
            className="mx-0.5 font-bold text-brand-700 underline"
          >
            環境省の暑さ指数（WBGT）
          </a>
          で確認してください。
        </p>
        <p>
          Weather data ©{" "}
          <a href="https://openweathermap.org/" target="_blank" rel="noopener noreferrer" className="font-bold text-brand-700 underline">
            OpenWeather
          </a>
          （
          <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener noreferrer" className="underline">
            ODbL
          </a>
          ）
        </p>
      </footer>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  const id = `step-${n}`;
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 id={id} className="flex items-center gap-2 text-lg font-bold">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-brand-700 text-sm text-white">
          {n}
        </span>
        <span>
          <span className="sr-only">ステップ{n}：</span>
          {title}
        </span>
      </h2>
      {children}
    </section>
  );
}

/** 選んだ時刻と、表示している予報時刻がずれる場合の説明（よく使う予定を呼び出したときなど） */
function HourNote({ hour, slot, tz }: { hour: number | null; slot: ForecastSlot | null; tz: number }) {
  if (hour === null) return null;
  const label = Number.isInteger(hour) ? `${hour}時` : `${Math.floor(hour)}時${Math.round((hour % 1) * 60)}分`;
  if (!slot) {
    return <p className="text-xs text-amber-900">{label}ごろの予報は、この日にはありません（予報データなし）。</p>;
  }
  if (Math.abs(localHourOf(slot.dt, tz) - hour) < 0.01) return null;
  return (
    <p className="text-xs text-muted">
      {label}にいちばん近い {formatLocalTime(slot.dt, tz)} の予報を表示しています（予報は3時間ごと）。
    </p>
  );
}

function TimeInfo({ fetchedAt, now, tz, onRefresh }: { fetchedAt: number; now: number; tz: number; onRefresh: () => void }) {
  const stale = now - fetchedAt > STALE_AFTER_SECONDS;
  const deviceOffset = deviceUtcOffsetSeconds();
  return (
    <div className="space-y-1 text-xs text-muted">
      <p>
        データの取得時刻：{formatLocalDateTime(fetchedAt, tz)}（現地時刻）。同じ場所は最大10分間、前回取得したデータを表示します。
      </p>
      {tz !== deviceOffset ? (
        <p className="font-medium text-amber-900">
          この場所の時刻（{formatUtcOffset(tz)}）は、お使いの端末の時刻（{formatUtcOffset(deviceOffset)}
          ）と異なります。表示はすべて場所の現地時刻です。
        </p>
      ) : null}
      {stale ? (
        <p role="status" className="font-medium text-amber-900">
          最後の取得から30分以上たっています。
          <button type="button" onClick={onRefresh} className="ml-1 min-h-11 font-bold underline">
            最新の情報に更新する
          </button>
        </p>
      ) : (
        <button type="button" onClick={onRefresh} className="min-h-11 font-bold text-brand-700 underline">
          ↻ 予報を更新する
        </button>
      )}
    </div>
  );
}
