"use client";

// お気に入り地点の一覧。押すとその地点に切り替え、「×」で削除できる。

import type { FavoritePlace } from "@/lib/favorites";
import type { Place } from "@/lib/types";

type Props = {
  favorites: FavoritePlace[];
  currentId: string;
  onSelect: (place: Place) => void;
  onRemove: (favorite: FavoritePlace) => void;
};

export function FavoritesBar({ favorites, currentId, onSelect, onRemove }: Props) {
  if (favorites.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-bold">お気に入りの場所</p>
      <ul className="mt-1.5 flex flex-wrap gap-2">
        {favorites.map((f) => {
          const active = f.id === currentId;
          return (
            <li
              key={f.id}
              className={`flex items-center rounded-full border ${
                active ? "border-brand-700 bg-brand-700 text-white" : "border-brand-200 bg-white text-brand-800"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(f)}
                aria-current={active ? "true" : undefined}
                className="min-h-11 rounded-l-full py-1 pr-2 pl-4 text-left"
              >
                <span className="font-bold">{f.label}</span>
                {f.label !== f.name ? <span className="ml-1 text-xs">（{f.name}）</span> : null}
              </button>
              <button
                type="button"
                onClick={() => onRemove(f)}
                aria-label={`お気に入り「${f.label}」を削除`}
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
    </div>
  );
}
