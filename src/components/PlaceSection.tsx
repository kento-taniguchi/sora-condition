"use client";

// 「1. 場所を選ぶ」の部品。今の場所の表示・場所の変更（地名検索／現在地）・お気に入りの登録と選択。

import { useState, type FormEvent } from "react";
import { MAX_FAVORITES, MAX_LABEL_LENGTH, type FavoritePlace } from "@/lib/favorites";
import type { Place } from "@/lib/types";
import { FavoritesBar } from "./FavoritesBar";
import { PlacePicker } from "./PlacePicker";

type Props = {
  place: Place;
  currentId: string;
  favorites: FavoritePlace[];
  disabled: boolean;
  onSelect: (place: Place) => void;
  onAddFavorite: (label: string) => boolean;
  onRemoveFavorite: (favorite: FavoritePlace) => boolean;
};

export function PlaceSection({ place, currentId, favorites, disabled, onSelect, onAddFavorite, onRemoveFavorite }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [label, setLabel] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const saved = favorites.find((f) => f.id === currentId) ?? null;

  function select(next: Place) {
    onSelect(next);
    setPickerOpen(false);
    setSaving(false);
    setNotice(null);
  }

  function saveFavorite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ok = onAddFavorite(label);
    setNotice(
      ok
        ? `「${label.trim() || place.name}」としてお気に入りに保存しました。`
        : "このブラウザでは保存できませんでした（プライベートブラウズなど、保存が使えない設定の可能性があります）。表示はこの画面を開いている間だけ残ります。",
    );
    setSaving(false);
    setLabel("");
  }

  function remove(f: FavoritePlace) {
    const ok = onRemoveFavorite(f);
    setNotice(ok ? `お気に入り「${f.label}」を削除しました。` : "このブラウザでは保存内容を更新できませんでした。");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-muted">いまの場所</p>
          <p className="text-2xl font-bold">
            {saved && saved.label !== place.name ? `${saved.label}（${place.name}）` : place.name}
          </p>
          {place.detail ? <p className="text-sm text-muted">{place.detail}</p> : null}
        </div>
        <button
          type="button"
          aria-expanded={pickerOpen}
          aria-controls="place-picker"
          onClick={() => setPickerOpen((v) => !v)}
          disabled={disabled}
          className="min-h-12 rounded-xl border-2 border-brand-700 bg-white px-4 font-bold text-brand-800 hover:bg-brand-50 disabled:border-slate-300 disabled:text-slate-400"
        >
          {pickerOpen ? "閉じる" : "場所を変える"}
        </button>
      </div>

      {pickerOpen ? (
        <div id="place-picker" className="rounded-2xl border border-brand-100 bg-white p-4">
          <PlacePicker disabled={disabled} onSelect={select} />
        </div>
      ) : null}

      <FavoritesBar favorites={favorites} currentId={currentId} onSelect={select} onRemove={remove} />

      {!saved && !saving ? (
        <button
          type="button"
          onClick={() => setSaving(true)}
          disabled={favorites.length >= MAX_FAVORITES}
          className="min-h-11 text-sm font-bold text-brand-700 underline disabled:text-slate-400 disabled:no-underline"
        >
          {favorites.length >= MAX_FAVORITES
            ? `お気に入りは${MAX_FAVORITES}件までです（不要なものを削除してください）`
            : `☆ この場所（${place.name}）をお気に入りに保存`}
        </button>
      ) : null}

      {saving ? (
        <form onSubmit={saveFavorite} className="space-y-1.5 rounded-2xl bg-brand-50 p-3">
          <label htmlFor="fav-label" className="text-sm font-bold">
            名前を付けて保存（省略すると「{place.name}」）
          </label>
          <div className="flex gap-2">
            <input
              id="fav-label"
              value={label}
              maxLength={MAX_LABEL_LENGTH}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="例：自宅、職場、実家"
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base"
            />
            <button type="submit" className="min-h-12 shrink-0 rounded-xl bg-brand-700 px-4 font-bold text-white hover:bg-brand-800">
              保存
            </button>
          </div>
          <button type="button" onClick={() => setSaving(false)} className="min-h-11 text-sm text-brand-700 underline">
            やめる
          </button>
        </form>
      ) : null}

      <p aria-live="polite" className="text-sm text-brand-800">
        {notice}
      </p>
      <p className="text-xs text-muted">
        お気に入りは、この端末のこのブラウザ内だけに保存されます（別の端末・ブラウザとは共有されません）。
      </p>
    </div>
  );
}
