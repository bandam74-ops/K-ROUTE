import type { Finding } from "./analyzer";
import { getCategory, subLabel } from "./categories";
import { DEFAULT_PROFILE } from "./profile";
import type { CategoryKey, Place, Text } from "./types";

/** 방문 후기 (본인만 열람 — 공개 방문객 평점이 아님) */
export type Review = {
  placeId: string;
  rating: number; // 1~5
  /** 기준별 만족도 1~5 (profile.ts criteria key) */
  criteria: Record<string, number>;
  /** 이번 방문에서 중요했던 기준 */
  important: string[];
  note: string;
  revisit: boolean;
  visitedOn: string | null;
  updatedAt?: string;
};

/**
 * 후기 → 취향 학습 제안. 자동 반영하지 않고 사용자가 고른 항목만 취향 기록으로 저장된다.
 * - 만족(★4~5): 이 장소의 세부 유형·지역 선호 ↑ / 다시 가고 싶음: 분야 선호 ↑
 * - 불만족(★1~2): 세부 유형 선호 ↓
 * - 중요했던 점: 해당 기준 가중치 ↑
 */
export function suggestFromReview(
  place: Place,
  r: Review,
  subText: (cat: CategoryKey, key: string) => Text | undefined = (c, k) => subLabel(getCategory(c)!, k),
): Finding[] {
  const out: Finding[] = [];
  const cat = place.category;
  const catLabel = getCategory(cat)!.label;
  const id = (s: string) => `review:${place.id}:${s}`;
  const matched = `★${r.rating} ${place.name.ko}`;

  if (r.rating >= 4) {
    const d = r.rating === 5 ? 1.5 : 1;
    for (const s of place.subcategories) {
      const l = subText(cat, s) ?? { ko: s, en: s };
      out.push({ id: id(`sub:${s}`), label: l, positive: true, strong: r.rating === 5, matched,
        explain: { ko: `‘${l.ko}’ 유형을 더 추천`, en: `More '${l.en}' places` }, topics: [cat], effects: [{ kind: "sub", category: cat, sub: s, delta: d }] });
    }
    const region = `${place.region.sido} ${place.region.sigungu}`;
    out.push({ id: id("region"), label: { ko: region, en: region }, positive: true, strong: false, matched,
      explain: { ko: `${region} 지역 장소를 조금 더 추천`, en: `Slightly more places in ${region}` }, topics: ["region"],
      effects: [{ kind: "region", sido: place.region.sido, sigungu: place.region.sigungu, delta: 0.5 }] });
  } else if (r.rating <= 2) {
    for (const s of place.subcategories) {
      const l = subText(cat, s) ?? { ko: s, en: s };
      out.push({ id: id(`sub:${s}`), label: l, positive: false, strong: r.rating === 1, matched,
        explain: { ko: `‘${l.ko}’ 유형은 덜 추천`, en: `Fewer '${l.en}' places` }, topics: [cat], effects: [{ kind: "sub", category: cat, sub: s, delta: -1 }] });
    }
  }
  if (r.revisit) {
    out.push({ id: id("category"), label: catLabel, positive: true, strong: false, matched,
      explain: { ko: `${catLabel.ko} 분야 비중 ↑ (다시 가고 싶음)`, en: `More ${catLabel.en} (would revisit)` }, topics: [cat], effects: [{ kind: "category", category: cat, delta: 1 }] });
  }
  for (const key of r.important) {
    const c = DEFAULT_PROFILE[cat].criteria.find((x) => x.key === key);
    if (!c) continue;
    out.push({ id: id(`crit:${key}`), label: c.label, positive: true, strong: false, matched,
      explain: { ko: `${catLabel.ko}에서 ‘${c.label.ko}’ 가중치 ↑`, en: `'${c.label.en}' weight ↑ for ${catLabel.en}` }, topics: [cat],
      effects: [{ kind: "criterion", category: cat, criterion: key, delta: 4 }] });
  }
  return out;
}
