"use client";

// 地点を選ぶ部品：都市名の検索と、「現在地を使う」ボタン。

import { useRef, useState, type FormEvent } from "react";
import { ClientApiError, reverseGeocode, searchCities } from "@/lib/client-api";
import { ERROR_MESSAGES } from "@/lib/messages";
import type { GeocodeCandidate, Place } from "@/lib/types";
import { parseCoords, validateCityQuery, MAX_QUERY_LENGTH } from "@/lib/validate";

type Props = {
  disabled: boolean;
  onSelect: (place: Place) => void;
};

type SearchState =
  | { kind: "idle" }
  | { kind: "invalid"; message: string }
  | { kind: "loading" }
  | { kind: "results"; query: string; candidates: GeocodeCandidate[] }
  | { kind: "error"; title: string; description: string };

type GeoState = { kind: "idle" } | { kind: "locating" } | { kind: "error"; message: string };

const GEO_MESSAGES = {
  denied:
    "位置情報の利用が許可されませんでした。都市名の検索はそのまま使えます。現在地を使う場合は、ブラウザのアドレスバー付近の設定から位置情報を許可してください。",
  unavailable: "現在地を取得できませんでした。電波の良い場所で再度お試しいただくか、都市名で検索してください。",
  timeout: "現在地の取得に時間がかかり、中断しました。もう一度お試しいただくか、都市名で検索してください。",
  unsupported: "このブラウザでは位置情報を利用できません。都市名で検索してください。",
  insecure:
    "位置情報は、安全な接続（https）または localhost でのみ利用できます。都市名で検索してください。",
} as const;

export function PlacePicker({ disabled, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ kind: "idle" });
  const [geo, setGeo] = useState<GeoState>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);
  const searchSeq = useRef(0);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (search.kind === "loading") return; // 連続で送らない
    const check = validateCityQuery(query);
    if (!check.ok) {
      setSearch({ kind: "invalid", message: check.message });
      inputRef.current?.focus();
      return;
    }
    const seq = ++searchSeq.current;
    setSearch({ kind: "loading" });
    try {
      const candidates = await searchCities(check.value);
      if (seq !== searchSeq.current) return;
      setSearch({ kind: "results", query: check.value, candidates });
    } catch (err) {
      if (seq !== searchSeq.current) return;
      const code = err instanceof ClientApiError ? err.code : "UPSTREAM";
      const msg = ERROR_MESSAGES[code];
      setSearch({ kind: "error", title: msg.title, description: msg.description });
    }
  }

  function choose(c: GeocodeCandidate) {
    onSelect({ name: c.name, detail: c.detail, lat: c.lat, lon: c.lon });
    setSearch({ kind: "idle" });
    setQuery("");
  }

  function useCurrentLocation() {
    if (geo.kind === "locating") return;
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setGeo({ kind: "error", message: GEO_MESSAGES.insecure });
      return;
    }
    if (!("geolocation" in navigator)) {
      setGeo({ kind: "error", message: GEO_MESSAGES.unsupported });
      return;
    }
    setGeo({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = parseCoords(pos.coords.latitude, pos.coords.longitude);
        if (!coords.ok) {
          setGeo({ kind: "error", message: GEO_MESSAGES.unavailable });
          return;
        }
        // 地名がわからなくても天気は表示できるので、地名の取得に失敗しても続ける
        let nameInfo: GeocodeCandidate | null = null;
        try {
          nameInfo = await reverseGeocode(coords.lat, coords.lon);
        } catch {
          nameInfo = null;
        }
        setGeo({ kind: "idle" });
        onSelect({
          name: nameInfo ? `${nameInfo.name}（現在地付近）` : "現在地付近",
          detail: nameInfo?.detail ?? "",
          lat: coords.lat,
          lon: coords.lon,
        });
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? GEO_MESSAGES.denied
            : err.code === err.TIMEOUT
              ? GEO_MESSAGES.timeout
              : GEO_MESSAGES.unavailable;
        setGeo({ kind: "error", message });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  }

  const invalid = search.kind === "invalid";

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} noValidate role="search" aria-label="都市名で地点を検索">
        <label htmlFor="city" className="text-sm font-bold">
          都市名で探す
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            ref={inputRef}
            id="city"
            type="search"
            inputMode="search"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={MAX_QUERY_LENGTH + 10}
            placeholder="例：福井市、金沢、Tokyo"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (invalid) setSearch({ kind: "idle" });
            }}
            disabled={disabled}
            aria-invalid={invalid}
            aria-describedby={invalid ? "city-error" : "city-help"}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base placeholder:text-slate-500 focus:border-brand-500 disabled:bg-slate-100 aria-[invalid=true]:border-rose-600"
          />
          <button
            type="submit"
            disabled={disabled || search.kind === "loading"}
            className="min-h-12 shrink-0 rounded-xl bg-brand-700 px-5 font-bold text-white hover:bg-brand-800 disabled:bg-slate-400"
          >
            {search.kind === "loading" ? "検索中…" : "検索"}
          </button>
        </div>
        {invalid ? (
          <p id="city-error" role="alert" className="mt-1.5 text-sm font-medium text-rose-700">
            {search.message}
          </p>
        ) : (
          <p id="city-help" className="mt-1.5 text-xs text-muted">
            日本語でも英字でも検索できます。見つからないときは「Fukui」のように英字でもお試しください。
          </p>
        )}
      </form>

      <div aria-live="polite">
        {search.kind === "loading" ? <p className="text-sm text-muted">候補を探しています…</p> : null}
        {search.kind === "error" ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
            <p className="font-bold">{search.title}</p>
            <p className="mt-1">{search.description}</p>
          </div>
        ) : null}
        {search.kind === "results" && search.candidates.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
            <p className="font-bold">「{search.query}」に当てはまる地点が見つかりませんでした。</p>
            <ul className="mt-1 list-disc pl-5 text-muted">
              <li>「福井市」→「福井」のように、短くして試す</li>
              <li>「Fukui」「Kanazawa」のように英字で試す</li>
              <li>海外の都市は「Paris, FR」のように国の記号を付ける</li>
            </ul>
          </div>
        ) : null}
        {search.kind === "results" && search.candidates.length > 0 ? (
          <div>
            <p className="text-sm font-bold">
              候補が{search.candidates.length}件見つかりました。地点を選んでください。
            </p>
            <ul className="mt-2 space-y-2">
              {search.candidates.map((c) => (
                <li key={`${c.lat},${c.lon}`}>
                  <button
                    type="button"
                    onClick={() => choose(c)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-left hover:border-brand-500 hover:bg-brand-50"
                  >
                    <span>
                      <span className="block font-bold">{c.name}</span>
                      <span className="block text-xs text-muted">{c.detail || "地域情報なし"}</span>
                    </span>
                    <span aria-hidden="true" className="text-brand-700">
                      選ぶ ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setSearch({ kind: "idle" })}
              className="mt-2 min-h-11 text-sm text-brand-700 underline"
            >
              候補を閉じる
            </button>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl bg-brand-50 p-3">
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={disabled || geo.kind === "locating"}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-brand-600 bg-white px-4 font-bold text-brand-800 hover:bg-brand-100 disabled:border-slate-300 disabled:text-slate-500"
        >
          <span aria-hidden="true">📍</span>
          {geo.kind === "locating" ? "現在地を取得しています…" : "現在地を使う"}
        </button>
        <p className="mt-2 text-xs text-muted">
          現在地の天気を調べるためだけに位置情報を使います。位置は約100m単位に丸めて天気の取得に使い、保存しません。
        </p>
        {geo.kind === "error" ? (
          <p role="alert" className="mt-2 text-sm font-medium text-rose-800">
            {geo.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
