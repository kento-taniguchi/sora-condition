"use client";

// お気に入り地点の一覧。押すとその地点に切り替え、「×」で削除できる。

import type { FavoritePlace } from "@/lib/favorites";
import type { Place } from "@/lib/types";

type Props = {
  favorites: FavoritePlace[];
  currentId: string;
  disabled: boolean;
  onSelect: (place: Place) => void;
  onRemove: (id: string) => void;
};

export function FavoritesBar({ favorites, currentId, disabled, onSelect, onRemove }: Props) {
  return (
    <section aria-labelledby="fav-title">
      <h2 id="fav-title" className="text-sm font-bold">
        お気に入り地点
      </h2>
      {favorites.length === 0 ? (
        <p className="mt-1 text-xs text-muted">
          まだありません。地点を表示して「☆ お気に入りに追加」を押すと、ここからすぐ選べます。
        </p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {favorites.map((f) => {
            const active = f.id === currentId;
            return (
              <li
                key={f.id}
                className={`flex items-center rounded-full border ${
                  active ? "border-brand-600 bg-brand-700 text-white" : "border-brand-200 bg-white text-brand-800"
                }`}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(f)}
                  aria-current={active ? "true" : undefined}
                  className="min-h-11 rounded-l-full py-1 pr-2 pl-4 font-bold"
                >
                  {f.name}
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(f.id)}
                  aria-label={`${f.name}をお気に入りから削除`}
                  className={`grid size-11 place-items-center rounded-r-full text-lg ${
                    active ? "hover:bg-brand-800" : "text-slate-600 hover:bg-brand-50"
                  }`}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">
        お気に入りはこの端末のこのブラウザ内だけに保存されます（別の端末・ブラウザとは共有されません）。
      </p>
    </section>
  );
}
