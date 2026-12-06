"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import FilterBar from "@/components/FilterBar";
import KakaoMap from "@/components/KakaoMap";
import { PlaceGrid } from "@/components/PlaceCard";
import { CATEGORIES } from "@/lib/categories";
import type { CategoryKey } from "@/lib/types";
import { usePrefs } from "@/lib/prefs";
import { distanceKm } from "@/lib/geo";
import { filterPlaces, rankPlaces, type PlaceWithMatch, type SortKey } from "@/lib/repository";

export default function ExploreView({ categoryKey }: { categoryKey: CategoryKey }) {
  const { locale, score, places: all, getCat } = usePrefs();
  const cat = getCat(categoryKey)!;
  const ko = locale === "ko";
  const sp = useSearchParams();
  const get = (k: string) => sp.get(k) || undefined;
  const near = get("sort") === "near";
  const sort = (["match", "name", "status"].includes(get("sort") ?? "") ? get("sort") : "match") as SortKey;
  const router = useRouter();
  const [showMap, setShowMap] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState("");

  // 가까운 순: 브라우저 위치 권한 요청 (위치는 서버로 보내지 않음)
  useEffect(() => {
    if (!near || me) return;
    if (!("geolocation" in navigator)) return setGeoMsg(ko ? "이 브라우저는 위치 기능을 지원하지 않습니다." : "Geolocation not supported.");
    setGeoMsg(ko ? "현재 위치 확인 중…" : "Locating…");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGeoMsg(""); },
      () => setGeoMsg(ko ? "위치 권한이 없어 맞춤 적합도순으로 표시합니다." : "Location denied — showing best match."),
      { timeout: 10000, maximumAge: 300000 },
    );
  }, [near, me, ko]);
  const sido = get("sido"), sigungu = get("sigungu"), sub = get("sub"), real = get("real");

  const places = useMemo<PlaceWithMatch[]>(() => {
    const ranked = rankPlaces(filterPlaces(all, { category: cat.key, sido, sigungu, sub, realOnly: real === "1" }), score, sort);
    if (!near || !me) return ranked;
    return ranked
      .map((p) => (p.coords && p.status !== "sample" ? { ...p, distanceKm: distanceKm(me, p.coords) } : p))
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  }, [all, cat.key, sido, sigungu, sub, real, score, sort, near, me]);
  const mapPoints = places.filter((p) => p.coords && p.status !== "sample").map((p) => ({ id: p.id, lat: p.coords!.lat, lng: p.coords!.lng, title: p.name[locale] }));
  const allCount = filterPlaces(all, { category: cat.key }).length;

  return (
    <div>
      <section className={`bg-gradient-to-br ${cat.gradient} text-white`}>
        <div className="container-page py-12">
          <div className="text-xs font-bold tracking-[0.25em] text-white/80">{cat.code}</div>
          <h1 className="font-serif text-4xl">{cat.icon} {cat.label[locale]}</h1>
          <p className="mt-2 text-white/90">{cat.tagline[locale]}</p>
          <nav className="mt-6 flex flex-wrap gap-2 text-sm" aria-label={ko ? "카테고리" : "Categories"}>
            {CATEGORIES.map((c) => (
              <Link key={c.key} href={`/explore/${c.key}`} className={`rounded-full px-3 py-1 ring-1 ring-white/40 ${c.key === cat.key ? "bg-white text-forest-900" : "hover:bg-white/15"}`}>
                {c.label[locale]}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <div className="container-page mt-6 space-y-5">
        <div className="flex flex-wrap gap-2">
          <Link href={`/explore/${cat.key}`} className={`rounded-full px-3 py-1 text-sm ring-1 ring-ivory-300 ${!sub ? "bg-forest-800 text-ivory-50" : "bg-white hover:bg-ivory-50"}`}>
            {ko ? "전체" : "All"}
          </Link>
          {cat.subcategories.map((s) => {
            const qs = new URLSearchParams({ ...(sido ? { sido } : {}), ...(sigungu ? { sigungu } : {}), sub: s.key });
            return (
              <Link key={s.key} href={`/explore/${cat.key}?${qs}`} className={`rounded-full px-3 py-1 text-sm ring-1 ring-ivory-300 ${sub === s.key ? "bg-forest-800 text-ivory-50" : "bg-white hover:bg-ivory-50"}`}>
                {s.label[locale]}
              </Link>
            );
          })}
        </div>

        <FilterBar key={sp.toString()} category={cat} values={{ sido, sigungu, sub, sort, real }} />

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-ink-600">
            <strong className="text-forest-900">{places.length}</strong>
            {ko ? `개의 장소 (전체 ${allCount}개 중)` : ` of ${allCount} places`}
          </p>
          <div className="flex items-center gap-3">
            <p className="text-xs text-ink-400">{ko ? "MATCH = 나의 맞춤 적합도 (방문객 평점과 별개)" : "MATCH = your personal match (not a visitor rating)"}</p>
            <button onClick={() => setShowMap((v) => !v)} className="rounded-full bg-white px-3 py-1 text-xs ring-1 ring-ivory-300" aria-pressed={showMap}>🗺 {showMap ? (ko ? "지도 닫기" : "Hide map") : ko ? "지도 보기" : "Map"}</button>
          </div>
        </div>
        {near && (geoMsg || me) && (
          <p className="text-xs text-ink-600" role="status">
            {geoMsg || (ko ? `내 위치 기준 직선거리 순 · 좌표가 확인된 ${places.filter((p) => p.distanceKm !== undefined).length}곳 우선 (이동 시간은 4차에서 계산)` : "Sorted by straight-line distance from you")}
          </p>
        )}
        {showMap && <KakaoMap points={mapPoints} onSelect={(id) => router.push(`/place/${id}`)} className="h-80" />}

        {places.length > 0 ? (
          <PlaceGrid places={places} />
        ) : (
          <div className="rounded-2xl bg-white p-10 text-center ring-1 ring-ivory-200">
            <p className="text-ink-600">{ko ? "조건에 맞는 장소가 아직 없습니다." : "No places match yet."}</p>
            <p className="mt-1 text-xs text-ink-400">
              {ko ? "현재 데이터는 천안·아산·태안·서산 중심이며, 관리자가 확인한 장소부터 순차적으로 늘어납니다." : "Data currently covers Cheonan, Asan, Taean, Seosan and grows as places are reviewed."}
            </p>
            <Link href={`/explore/${cat.key}`} className="mt-4 inline-block text-sm text-forest-700 underline">{ko ? "필터 초기화" : "Reset filters"}</Link>
          </div>
        )}
      </div>
    </div>
  );
}
