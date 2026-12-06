import { QUESTIONS, type Finding, type Topic } from "./analyzer";
import { getCategory, subLabel } from "./categories";
import { computeMatch, type MatchResult } from "./match";
import { DEFAULT_PROFILE, type TasteProfile } from "./profile";
import type { CategoryKey, Place, Text } from "./types";

/** 사용자가 확인하고 반영한 입력 1건 */
export type TasteEntry = { id: string; at: string; text: string; findings: Finding[] };

export type DerivedTaste = {
  weightDelta: Record<CategoryKey, Record<string, number>>;
  sub: Record<string, number>; // "eat:eojuk"
  category: Record<CategoryKey, number>;
  region: Record<string, number>; // "충남" | "충남/아산시"
  keyword: Record<string, number>;
  topics: Record<Topic, number>;
  findingCount: number;
};

const CATS: CategoryKey[] = ["eat", "rest", "play", "see", "stay"];
const TOPICS: Topic[] = ["eat", "rest", "play", "see", "stay", "region", "company"];

/** 입력 기록을 순서대로 다시 적용해 현재 취향 상태를 만든다 (기록 삭제 = 재계산). */
export function deriveTaste(entries: TasteEntry[]): DerivedTaste {
  const d: DerivedTaste = {
    weightDelta: { eat: {}, rest: {}, play: {}, see: {}, stay: {} },
    sub: {},
    category: { eat: 0, rest: 0, play: 0, see: 0, stay: 0 },
    region: {},
    keyword: {},
    topics: { eat: 0, rest: 0, play: 0, see: 0, stay: 0, region: 0, company: 0 },
    findingCount: 0,
  };
  const add = (rec: Record<string, number>, k: string, v: number) => (rec[k] = Math.round(((rec[k] ?? 0) + v) * 10) / 10);

  for (const entry of entries) {
    for (const f of entry.findings) {
      d.findingCount++;
      for (const t of f.topics) d.topics[t]++;
      for (const ef of f.effects) {
        if (ef.kind === "criterion") add(d.weightDelta[ef.category], ef.criterion, ef.delta);
        else if (ef.kind === "sub") add(d.sub, `${ef.category}:${ef.sub}`, ef.delta);
        else if (ef.kind === "category") d.category[ef.category] = Math.round((d.category[ef.category] + ef.delta) * 10) / 10;
        else if (ef.kind === "region") add(d.region, ef.sigungu ? `${ef.sido}/${ef.sigungu}` : ef.sido, ef.delta);
        else add(d.keyword, ef.keyword, ef.delta);
      }
    }
  }
  return d;
}

/** 기본 가중치 + 조정값 → 최소 5%, 합계 100%로 재정규화 */
export function adjustedProfile(d: DerivedTaste): TasteProfile {
  const out = {} as TasteProfile;
  for (const c of CATS) {
    const base = DEFAULT_PROFILE[c];
    const raw = base.criteria.map((cr) => Math.max(5, cr.weight + (d.weightDelta[c][cr.key] ?? 0)));
    const sum = raw.reduce((a, b) => a + b, 0);
    const w = raw.map((x) => Math.round((x / sum) * 100));
    const diff = 100 - w.reduce((a, b) => a + b, 0);
    w[w.indexOf(Math.max(...w))] += diff;
    out[c] = { ...base, criteria: base.criteria.map((cr, i) => ({ ...cr, weight: w[i] })) };
  }
  return out;
}

export type PersonalMatch = {
  score: number | null;
  /** 정렬용 소수점 점수 */
  raw: number;
  /** 보정 근거 점수 합계 (상한 적용 전) */
  points: number;
  base: MatchResult;
  bonus: number;
  reasons: { text: Text; delta: number }[];
  personalized: boolean;
};

const BONUS_CAP = 25;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * 개인 맞춤 적합도 = (조정된 가중치로 계산한 기본 적합도) + 맞춤 보정(최대 ±25)
 * 맞춤 보정 근거: 선호/비선호 세부유형, 분야, 지역, 키워드
 */
export function personalMatch(
  place: Place,
  d: DerivedTaste | null,
  profile?: TasteProfile,
  subText: (cat: CategoryKey, key: string) => Text | undefined = (c, k) => subLabel(getCategory(c)!, k),
): PersonalMatch {
  if (!d || d.findingCount === 0) {
    const base = computeMatch(place);
    return { score: base.score, raw: base.score ?? -1, points: 0, base, bonus: 0, reasons: [], personalized: false };
  }
  const base = computeMatch(place, profile ?? adjustedProfile(d));
  const reasons: { text: Text; delta: number }[] = [];

  for (const s of place.subcategories) {
    const v = d.sub[`${place.category}:${s}`];
    const l = subText(place.category, s);
    if (v) reasons.push({ text: { ko: `‘${l?.ko ?? s}’ 유형 선호`, en: `'${l?.en ?? s}' preference` }, delta: v * 3 });
  }
  const cv = d.category[place.category];
  if (cv) reasons.push({ text: { ko: `${getCategory(place.category)!.label.ko} 분야 선호`, en: `${getCategory(place.category)!.label.en} preference` }, delta: cv * 1.5 });
  const gv = d.region[`${place.region.sido}/${place.region.sigungu}`];
  if (gv) reasons.push({ text: { ko: `${place.region.sigungu} 지역 선호도`, en: `${place.region.sigungu} preference` }, delta: gv * 3 });
  const sv = d.region[place.region.sido];
  if (sv) reasons.push({ text: { ko: `${place.region.sido} 지역 선호도`, en: `${place.region.sido} preference` }, delta: sv * 1.5 });

  const hay = [place.name.ko, place.summary.ko, place.menu?.ko ?? "", ...place.tags.map((t) => t.ko)].join(" ");
  for (const [k, v] of Object.entries(d.keyword)) {
    if (v && hay.includes(k)) reasons.push({ text: { ko: `‘${k}’ 키워드`, en: `'${k}' keyword` }, delta: v * 3 });
  }

  const points = clamp(reasons.reduce((a, r) => a + r.delta, 0), -BONUS_CAP, BONUS_CAP);
  if (base.score === null) return { score: null, raw: -1, points: Math.round(points), base, bonus: 0, reasons: roundReasons(reasons), personalized: true };
  // 100점에 가까울수록 상승폭이 줄어들도록(포화 방지) 보정 점수를 적용
  const b = base.score;
  const raw = points >= 0 ? b + (100 - b) * (points / (points + 15)) : b - b * (-points / (-points + 40));
  const score = Math.round(raw);
  return { score, raw, points: Math.round(points), base, bonus: score - b, reasons: roundReasons(reasons), personalized: true };
}

function roundReasons(rs: { text: Text; delta: number }[]) {
  return rs.map((r) => ({ ...r, delta: Math.round(r.delta * 10) / 10 }));
}

/** 입력 범위 기준 이해도 (7개 주제 중 입력이 있는 주제 비율, 주제별 최대 2회까지 가산) */
export function understanding(d: DerivedTaste): number {
  const pts = TOPICS.reduce((a, t) => a + Math.min(2, d.topics[t]), 0);
  return Math.round((pts / (TOPICS.length * 2)) * 100);
}

export function nextQuestion(d: DerivedTaste, askedCount: number) {
  const sorted = [...QUESTIONS].sort((a, b) => d.topics[a.topic] - d.topics[b.topic]);
  const min = d.topics[sorted[0].topic];
  const candidates = sorted.filter((q) => d.topics[q.topic] === min);
  return candidates[askedCount % candidates.length];
}
