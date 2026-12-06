import { PLACES } from "./data/places";
import type { PersonalMatch } from "./taste";
import type { CategoryKey, DataStatus, Place } from "./types";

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

export type PlaceWithMatch = Place & { match: PersonalMatch };
export type Scorer = (p: Place) => PersonalMatch;

const STATUS_ORDER: Record<DataStatus, number> = { verified: 0, unverified: 1, sample: 2 };

/**
 * 장소 저장소.
 * 1차: 정적 시드 데이터. 2차: 같은 시그니처로 DB(PostgreSQL) 조회로 교체한다.
 */
export function filterPlaces(query: PlaceQuery = {}): Place[] {
  const q = query.q?.trim().toLowerCase();
  return PLACES.filter((p) => {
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

/** 개인 맞춤 적합도(scorer)를 붙이고 정렬 */
export function rankPlaces(places: Place[], scorer: Scorer, sort: SortKey = "match"): PlaceWithMatch[] {
  return places
    .map((p) => ({ ...p, match: scorer(p) }))
    .sort((a, b) => {
      if (sort === "name") return a.name.ko.localeCompare(b.name.ko, "ko");
      if (sort === "status") return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.match.raw - a.match.raw;
      return b.match.raw - a.match.raw;
    });
}

export function getPlace(id: string): Place | undefined {
  return PLACES.find((x) => x.id === id);
}

/** 같은 시·군의 다른 장소 (같은 카테고리 우선) */
export function relatedPlaces(place: Place, scorer: Scorer, limit = 4): PlaceWithMatch[] {
  return rankPlaces(
    PLACES.filter((p) => p.id !== place.id && p.region.sigungu === place.region.sigungu),
    scorer,
  )
    .sort((a, b) => Number(b.category === place.category) - Number(a.category === place.category))
    .slice(0, limit);
}

export function countByCategory(): Record<CategoryKey, number> {
  const out = { eat: 0, rest: 0, play: 0, see: 0, stay: 0 } as Record<CategoryKey, number>;
  for (const p of PLACES) out[p.category]++;
  return out;
}

export const ALL_PLACE_IDS = PLACES.map((p) => p.id);
