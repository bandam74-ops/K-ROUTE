import { DEFAULT_PROFILE, type TasteProfile } from "./profile";
import type { Place, Text } from "./types";

export type MatchBreakdown = {
  key: string;
  label: Text;
  weight: number;
  /** 결측 기준 제외 후 재정규화된 가중치 (%) */
  effectiveWeight: number;
  value: number | null;
};

export type MatchResult = {
  /** 0~100. 평가된 기준이 하나도 없으면 null */
  score: number | null;
  breakdown: MatchBreakdown[];
  /** 결측으로 제외된 기준의 원래 가중치 합 */
  missingWeight: number;
};

/**
 * 취향 적합도 = Σ(기준 가중치 × 장소 속성값) / Σ(평가된 기준의 가중치)
 *
 * - 방문객 평점과는 별개의 지표다 (방문객 평점은 visitorRating 에 따로 표시).
 * - 아직 평가되지 않은 기준(null)은 산출에서 제외하고 남은 가중치로 재정규화하며,
 *   제외된 비율을 화면에 함께 표시해 점수의 근거가 투명하게 드러나도록 한다.
 * - 3차 개발에서 방문 후 평가·저장 기록을 반영한 학습형 보정이 추가된다.
 */
export function computeMatch(place: Place, profile: TasteProfile = DEFAULT_PROFILE): MatchResult {
  const criteria = profile[place.category].criteria;
  const available = criteria.filter((c) => typeof place.attributes[c.key] === "number");
  const availWeight = available.reduce((a, c) => a + c.weight, 0);
  const totalWeight = criteria.reduce((a, c) => a + c.weight, 0);

  const breakdown: MatchBreakdown[] = criteria.map((c) => {
    const v = place.attributes[c.key];
    const value = typeof v === "number" ? v : null;
    return {
      key: c.key,
      label: c.label,
      weight: c.weight,
      effectiveWeight: value === null || availWeight === 0 ? 0 : Math.round((c.weight / availWeight) * 100),
      value,
    };
  });

  if (availWeight === 0) return { score: null, breakdown, missingWeight: totalWeight };

  const sum = available.reduce((a, c) => a + c.weight * (place.attributes[c.key] as number), 0);
  return {
    score: Math.round(sum / availWeight),
    breakdown,
    missingWeight: totalWeight - availWeight,
  };
}
