// 選んだ日の「気温（折れ線）」と「降水確率（棒）」のグラフ。
// 色だけでなく、各点に数値を書き、凡例も文字で示す。数値は下の一覧でも確認できる。

import { formatLocalTime } from "@/lib/forecast";
import type { ForecastSlot } from "@/lib/types";

type Props = {
  slots: ForecastSlot[];
  timezoneOffset: number;
  selectedDt: number | null;
};

const W = 640;
const H = 300;
const PAD_X = 44;
const TEMP_TOP = 40;
const TEMP_BOTTOM = 130;
const BAR_TOP = 176;
const BAR_BOTTOM = 252;

export function ForecastChart({ slots, timezoneOffset, selectedDt }: Props) {
  if (slots.length === 0) return null;
  const temps = slots.map((s) => s.temp).filter((t): t is number => t !== null);
  const min = temps.length ? Math.floor(Math.min(...temps)) - 1 : 0;
  const max = temps.length ? Math.ceil(Math.max(...temps)) + 1 : 1;
  const step = slots.length > 1 ? (W - PAD_X * 2) / (slots.length - 1) : 0;
  const xOf = (i: number) => (slots.length > 1 ? PAD_X + step * i : W / 2);
  const yOfTemp = (t: number) => TEMP_BOTTOM - ((t - min) / (max - min || 1)) * (TEMP_BOTTOM - TEMP_TOP);
  const barWidth = Math.min(44, slots.length > 1 ? step * 0.55 : 44);
  // 選択中の時間帯の背景の幅
  const hl = Math.min(80, Math.max(56, step - 4));

  const points = slots
    .map((s, i) => (s.temp !== null ? `${xOf(i)},${yOfTemp(s.temp)}` : null))
    .filter(Boolean)
    .join(" ");

  const summary = slots
    .map(
      (s) =>
        `${formatLocalTime(s.dt, timezoneOffset)} 気温${s.temp !== null ? `${Math.round(s.temp)}度` : "データなし"} 降水確率${
          s.popPercent !== null ? `${s.popPercent}%` : "データなし"
        }`,
    )
    .join("、");

  return (
    <figure className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">気温と降水確率の変化</span>
        <span className="flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1">
            <svg width="22" height="10" aria-hidden="true">
              <line x1="0" y1="5" x2="22" y2="5" stroke="#e07a1f" strokeWidth="3" />
              <circle cx="11" cy="5" r="3.5" fill="#fff" stroke="#e07a1f" strokeWidth="2" />
            </svg>
            気温（℃・折れ線）
          </span>
          <span className="flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm bg-brand-500" />
            降水確率（％・棒）
          </span>
        </span>
      </figcaption>

      <div className="mt-2 overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[480px]"
          role="img"
          aria-label={`3時間ごとの予報のグラフ。${summary}`}
        >
          {/* 区切り線 */}
          <line x1={PAD_X - 24} x2={W - PAD_X + 24} y1={BAR_BOTTOM} y2={BAR_BOTTOM} stroke="#cbd5e1" />
          <line x1={PAD_X - 24} x2={W - PAD_X + 24} y1={BAR_TOP} y2={BAR_TOP} stroke="#e2e8f0" strokeDasharray="4 4" />
          <text x={PAD_X - 24} y={BAR_TOP - 6} fontSize="12" fill="#4f6273">
            100%
          </text>

          {slots.map((s, i) => {
            const x = xOf(i);
            const selected = s.dt === selectedDt;
            const pop = s.popPercent;
            const barH = pop !== null ? ((BAR_BOTTOM - BAR_TOP) * pop) / 100 : 0;
            return (
              <g key={s.dt}>
                {selected ? (
                  <rect x={x - hl / 2} y={14} width={hl} height={H - 20} rx="10" fill="#f0f8ff" />
                ) : null}
                {/* 降水確率の棒 */}
                <rect x={x - barWidth / 2} y={BAR_BOTTOM - barH} width={barWidth} height={barH} rx="4" fill="#2b8ad8" />
                <text x={x} y={BAR_BOTTOM - barH - 6} textAnchor="middle" fontSize="15" fontWeight="700" fill="#0d4a7f">
                  {pop !== null ? `${pop}%` : "なし"}
                </text>
                {/* 時刻 */}
                <text x={x} y={H - 24 + 16} textAnchor="middle" fontSize="14" fill="#1b2a3a" fontWeight={selected ? 700 : 400}>
                  {formatLocalTime(s.dt, timezoneOffset)}
                </text>
              </g>
            );
          })}

          {/* 気温の折れ線 */}
          <polyline points={points} fill="none" stroke="#e07a1f" strokeWidth="3" strokeLinejoin="round" />
          {slots.map((s, i) =>
            s.temp !== null ? (
              <g key={`t-${s.dt}`}>
                <circle cx={xOf(i)} cy={yOfTemp(s.temp)} r="5" fill="#fff" stroke="#e07a1f" strokeWidth="3" />
                <text
                  x={xOf(i)}
                  y={yOfTemp(s.temp) - 12}
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="700"
                  fill="#8a3d00"
                >
                  {`${Math.round(s.temp)}℃`}
                </text>
              </g>
            ) : null,
          )}
        </svg>
      </div>
      <p className="mt-2 text-xs text-muted">
        降水確率は、それぞれの時刻から3時間の予報値です。詳しい数値は下の一覧でも確認できます。
        <span className="sm:hidden">グラフは横にスクロールできます。</span>
      </p>
    </figure>
  );
}
