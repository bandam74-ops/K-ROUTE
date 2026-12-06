"use client";

import Link from "next/link";
import { regionLabel } from "@/lib/regions";
import type { PlaceWithMatch } from "@/lib/repository";
import { usePrefs } from "@/lib/prefs";
import { MatchPill, PlaceVisual, StatusBadge } from "./ui";

export default function PlaceCard({ place }: { place: PlaceWithMatch }) {
  const { locale, getCat, subText } = usePrefs();
  const cat = getCat(place.category)!;
  const subs = place.subcategories
    .slice(0, 2)
    .map((k) => subText(place.category, k)?.[locale])
    .filter(Boolean);
  return (
    <Link
      href={`/place/${place.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-ivory-200 transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <PlaceVisual category={place.category} locale={locale} className="aspect-[4/3]" photo={place.photos?.[0]} alt={place.name[locale]} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-[0.18em] text-gold-600">{cat.code}</span>
          <StatusBadge status={place.status} locale={locale} />
        </div>
        <h3 className="font-semibold leading-snug text-forest-900 group-hover:text-forest-700">{place.name[locale]}</h3>
        <p className="text-xs text-ink-600">
          {regionLabel(place.region.sido, place.region.sigungu, locale)}
          {subs.length > 0 && <> · {subs.join(", ")}</>}
        </p>
        <p className="line-clamp-2 text-sm text-ink-600">{place.summary[locale]}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <MatchPill match={place.match} locale={locale} />
          {typeof place.distanceKm === "number" && <span className="text-xs text-ink-600">📍 {place.distanceKm < 10 ? place.distanceKm.toFixed(1) : Math.round(place.distanceKm)}km</span>}
        </div>
      </div>
    </Link>
  );
}

export function PlaceGrid({ places }: { places: PlaceWithMatch[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {places.map((p) => (
        <PlaceCard key={p.id} place={p} />
      ))}
    </div>
  );
}
