import type { PersonalMatch } from "./taste";
import type { CategoryKey, DataStatus, Place } from "./types";

/**
 * 장소 목록 필터·정렬 (순수 함수). 데이터는 서버(DB)에서 받아 전달한다.
 * 개인 맞춤 점수는 브라우저에서 계산되므로 정렬도 클라이언트에서 수행한다.
 */
export type SortKey = "match" | "name" | "status";

export type PlaceQuery = {
  q?: string;
  category?: CategoryKey;
  sido?: string;
  sigungu?: string;
  sub?: string;
  /** 실제 정보만 보기 (예시 데이터 제외) */
  realOnly?: boolean;
};

export type PlaceWithMatch = Place & { match: PersonalMatch; /** 내 위치 기준 직선거리(km) — 가까운 순 정렬 시 */ distanceKm?: number };
export type Scorer = (p: Place) => PersonalMatch;

const STATUS_ORDER: Record<DataStatus, number> = { verified: 0, unverified: 1, sample: 2 };

export function filterPlaces(places: Place[], query: PlaceQuery = {}): Place[] {
  const q = query.q?.trim().toLowerCase();
  return places.filter((p) => {
    if (query.category && p.category !== query.category) return false;
    if (query.sido && p.region.sido !== query.sido) return false;
    if (query.sigungu && p.region.sigungu !== query.sigungu) return false;
    if (query.sub && !p.subcategories.includes(query.sub)) return false;
    if (query.realOnly && p.status === "sample") return false;
    if (q) {
      const hay = [p.name.ko, p.name.en, p.summary.ko, p.summary.en, p.region.sido, p.region.sigungu, p.address ?? "", p.menu?.ko ?? "", ...p.tags.flatMap((t) => [t.ko, t.en])]
        .join(" ")
        .toLowerCase();
      if (!q.split(/\s+/).every((tok) => hay.includes(tok))) return false;
    }
    return true;
  });
}

export function rankPlaces(places: Place[], scorer: Scorer, sort: SortKey = "match"): PlaceWithMatch[] {
  return places
    .map((p) => ({ ...p, match: scorer(p) }))
    .sort((a, b) => {
      if (sort === "name") return a.name.ko.localeCompare(b.name.ko, "ko");
      if (sort === "status") return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.match.raw - a.match.raw;
      return b.match.raw - a.match.raw;
    });
}

/** 같은 시·군의 다른 장소 (같은 카테고리 우선) */
export function relatedPlaces(place: Place, candidates: Place[], scorer: Scorer, limit = 4): PlaceWithMatch[] {
  return rankPlaces(
    candidates.filter((p) => p.id !== place.id && p.region.sigungu === place.region.sigungu),
    scorer,
  )
    .sort((a, b) => Number(b.category === place.category) - Number(a.category === place.category))
    .slice(0, limit);
}

export function countByCategory(places: Place[]): Record<CategoryKey, number> {
  const out = { eat: 0, rest: 0, play: 0, see: 0, stay: 0 } as Record<CategoryKey, number>;
  for (const p of places) out[p.category]++;
  return out;
}
