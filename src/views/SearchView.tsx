"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import FilterBar from "@/components/FilterBar";
import { PlaceGrid } from "@/components/PlaceCard";
import { CATEGORIES } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";
import { filterPlaces, rankPlaces, type SortKey } from "@/lib/repository";

export default function SearchView() {
  const { locale, score, places } = usePrefs();
  const ko = locale === "ko";
  const sp = useSearchParams();
  const get = (k: string) => sp.get(k) || undefined;
  const q = get("q") ?? "";
  const sort = (["match", "name", "status"].includes(get("sort") ?? "") ? get("sort") : "match") as SortKey;
  const sido = get("sido"), sigungu = get("sigungu"), real = get("real");

  const results = useMemo(() => rankPlaces(filterPlaces(places, { q, sido, sigungu, realOnly: real === "1" }), score, sort), [places, q, sido, sigungu, real, score, sort]);
  // 전체 결과 vs 취향 맞춤 추천(맞춤 적합도 80 이상) 구분
  const picks = results.filter((p) => (p.match.score ?? 0) >= 80);

  return (
    <div className="container-page space-y-8 py-10">
      <div>
        <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">SEARCH</div>
        <h1 className="font-serif text-3xl text-forest-900">{q ? (ko ? <>“{q}” 검색 결과</> : <>Results for “{q}”</>) : ko ? "통합검색" : "Search"}</h1>
        <p className="mt-1 text-xs text-ink-400">
          {ko ? "현재는 K-ROUTE에 등록된 장소 안에서 검색합니다. 실시간 웹 검색을 통한 신규 장소 발굴은 3차 개발에서 연동됩니다." : "Searching places registered in K-ROUTE. Live web discovery arrives in phase 3."}
        </p>
      </div>

      <FilterBar key={sp.toString()} withQuery values={{ q, sido, sigungu, sort, real }} />

      {picks.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-forest-900">
            {ko ? "나의 취향 맞춤 추천" : "Picked for your taste"} <span className="text-sm font-normal text-ink-400">· MATCH 80+</span>
          </h2>
          <PlaceGrid places={picks} />
        </section>
      )}

      <section>
        <h2 className="mb-3 font-semibold text-forest-900">
          {ko ? "전체 검색 결과" : "All results"} <span className="text-sm font-normal text-ink-400">· {results.length}</span>
        </h2>
        {results.length > 0 ? (
          <PlaceGrid places={results} />
        ) : (
          <div className="rounded-2xl bg-white p-10 text-center text-sm text-ink-600 ring-1 ring-ivory-200">
            <p>{ko ? "일치하는 장소가 없습니다. 다른 검색어나 카테고리로 찾아보세요." : "Nothing found. Try another keyword or category."}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {CATEGORIES.map((c) => (
                <Link key={c.key} href={`/explore/${c.key}`} className="rounded-full bg-ivory-100 px-3 py-1 ring-1 ring-ivory-300">{c.icon} {c.label[locale]}</Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
