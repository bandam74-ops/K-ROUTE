import { REGIONS } from "./regions";
import type { CategoryKey, Text } from "./types";

/**
 * 맞춤형 취향 분석기 (규칙 기반).
 *
 * 사용자가 떠오르는 대로 입력한 문장을 절(clause) 단위로 나누고,
 *  1) 취향 사전(LEXICON)의 개념을 찾고
 *  2) 부정 표현(싫어, 별로, 피하고, ~지 않은 …)이 있으면 방향을 뒤집고
 *  3) 강조 표현(정말, 너무, 제일 …)이 있으면 강도를 높여
 * 추천 기준에 반영할 "발견(Finding)" 목록을 만든다.
 *
 * 결과는 바로 반영되지 않고 사용자가 확인·선택한 항목만 저장된다.
 * 3차 개발에서 Claude API 기반 해석을 이 인터페이스(analyze → Insight) 뒤에 연결한다.
 */

export type Effect =
  | { kind: "criterion"; category: CategoryKey; criterion: string; delta: number }
  | { kind: "sub"; category: CategoryKey; sub: string; delta: number }
  | { kind: "category"; category: CategoryKey; delta: number }
  | { kind: "region"; sido: string; sigungu?: string; delta: number }
  | { kind: "keyword"; keyword: string; delta: number };

export type Topic = CategoryKey | "region" | "company";

export type Finding = {
  id: string;
  label: Text;
  positive: boolean;
  strong: boolean;
  /** 원문에서 찾은 표현 */
  matched: string;
  /** 사용자가 읽을 수 있는 해석 */
  explain: Text;
  topics: Topic[];
  effects: Effect[];
};

export type Insight = { findings: Finding[]; unmatched: string[] };

type Pattern = string | RegExp;
type Entry = { id: string; label: Text; patterns: Pattern[]; topics: Topic[]; effects: Effect[]; like: Text; dislike: Text };

const W = 6; // 가중치 조정 단위 (%p)

const crit = (category: CategoryKey, criterion: string, delta = W): Effect => ({ kind: "criterion", category, criterion, delta });
const sub = (category: CategoryKey, s: string, delta = 1): Effect => ({ kind: "sub", category, sub: s, delta });
const cat = (category: CategoryKey, delta = 1): Effect => ({ kind: "category", category, delta });
const kw = (keyword: string, delta = 1): Effect => ({ kind: "keyword", keyword, delta });
const allValue = (delta: number): Effect[] => (["eat", "rest", "play", "see", "stay"] as CategoryKey[]).map((c) => crit(c, "value", delta));
const allCalm = (delta: number): Effect[] => [crit("rest", "calm", delta), crit("see", "calm", delta), crit("stay", "calm", delta)];
const allView = (delta: number): Effect[] => [crit("rest", "view", delta), crit("see", "scenery", delta), crit("stay", "view", delta)];

const e = (
  id: string,
  ko: string,
  en: string,
  patterns: Pattern[],
  topics: Topic[],
  effects: Effect[],
  like: [string, string],
  dislike: [string, string],
): Entry => ({ id, label: { ko, en }, patterns, topics, effects, like: { ko: like[0], en: like[1] }, dislike: { ko: dislike[0], en: dislike[1] } });

const LEXICON: Entry[] = [
  // ── 먹거리
  e("eojuk", "어죽", "Eojuk", ["어죽", "eojuk", "fish porridge"], ["eat"], [sub("eat", "eojuk", 2), kw("어죽", 2), cat("eat")], ["어죽 전문점을 우선 추천", "Prioritize eojuk specialists"], ["어죽 집은 덜 추천", "Fewer eojuk places"]),
  e("samgyeopsal", "삼겹살", "Samgyeopsal", ["삼겹", "pork belly", "samgyeopsal"], ["eat"], [sub("eat", "samgyeopsal", 2), cat("eat")], ["삼겹살 전문점을 우선 추천", "Prioritize samgyeopsal"], ["삼겹살 집은 덜 추천", "Fewer samgyeopsal places"]),
  e("sundae", "순대", "Sundae", ["순대", "sundae"], ["eat"], [kw("순대", 2), sub("eat", "local-food")], ["순대 맛집을 우선 추천", "Prioritize sundae"], ["순대는 덜 추천", "Less sundae"]),
  e("local-food", "향토음식", "Regional food", ["향토", "토속", "지역 음식", "지역음식", "로컬 음식", "local food"], ["eat"], [sub("eat", "local-food", 2)], ["지역 향토음식점을 우선 추천", "Prioritize regional cuisine"], ["향토음식점은 덜 추천", "Less regional cuisine"]),
  e("old-local", "노포", "Old local eateries", ["노포", "오래된 식당", "오래된 집", "옛날 식당", "허름", "소박"], ["eat"], [sub("eat", "old-local", 2), crit("eat", "mood", -3), crit("eat", "taste", 3)], ["소박한 노포를 우선 추천", "Prioritize humble old eateries"], ["노포는 덜 추천", "Fewer old eateries"]),
  e("single-menu", "단일 메뉴 전문점", "Single-dish specialists", ["전문점", "한 가지 메뉴", "한가지 메뉴", "단일 메뉴", "단일메뉴", "한 메뉴", "한우물", "specialist"], ["eat"], [sub("eat", "single-menu", 2), crit("eat", "taste")], ["한 가지 메뉴 전문점 우선 · 맛과 전문성 가중치 ↑", "Single-dish specialists · taste weight ↑"], ["전문점 우선순위 ↓", "Specialists less prioritized"]),
  e("taste", "음식의 맛", "Taste", ["맛집", "맛있", "맛이 좋", "맛 좋", "음식 맛", "delicious", "tasty"], ["eat"], [crit("eat", "taste"), cat("eat")], ["먹거리에서 맛과 전문성 가중치 ↑", "Taste weight ↑ for food"], ["맛 기준 가중치 ↓", "Taste weight ↓"]),
  e("hidden", "숨은 맛집", "Hidden gems", ["숨은", "현지인", "아는 사람만", "동네 맛집", "외곽", "hidden"], ["eat"], [sub("eat", "hidden", 2), sub("eat", "old-local")], ["숨은 맛집·외곽 식당 우선 추천", "Prioritize hidden & outskirts spots"], ["숨은 맛집 우선순위 ↓", "Hidden gems less prioritized"]),
  e("famous", "유명 맛집", "Famous spots", ["유명한", "유명세", "줄 서", "웨이팅", "핫플", "famous", "trendy"], ["eat"], [sub("eat", "hidden", -1), crit("eat", "trust", 3)], ["유명·인기 맛집도 적극 추천", "Include popular hotspots"], ["유명세·줄서는 곳보다 숨은 곳 우선", "Prefer hidden over famous"]),
  e("mood", "분위기·인테리어", "Atmosphere", ["인테리어", "분위기 좋", "분위기 있", "감성", "예쁜 식당", "atmosphere", "interior"], ["eat"], [crit("eat", "mood")], ["먹거리에서 분위기 가중치 ↑", "Atmosphere weight ↑"], ["분위기보다 맛 우선 · 분위기 가중치 ↓", "Taste over atmosphere · mood weight ↓"]),
  e("reviews", "후기·평점", "Reviews", ["리뷰", "평점", "후기", "검증된", "reviews", "rating"], ["eat"], [crit("eat", "trust")], ["방문객 평가·신뢰도 가중치 ↑", "Review & trust weight ↑"], ["평점보다 직접 경험 우선 · 신뢰도 가중치 ↓", "Trust weight ↓"]),
  e("vip-food", "접대 음식점", "VIP dining", ["한정식", "접대", "귀빈", "vip", "fine dining", "코스 요리"], ["eat", "company"], [sub("eat", "vip", 2), crit("eat", "mood", 3)], ["접대용 음식점(룸·한정식) 우선 추천", "Prioritize VIP dining"], ["접대형 음식점은 덜 추천", "Less VIP dining"]),

  // ── 가격
  e("cheap", "가성비", "Value for money", ["가성비", "저렴", "싼 ", "싸고", "부담 없", "착한 가격", "빠듯", "아껴", /예산이?\s?(적|빠듯|부족)/, "cheap", "affordable"], [], allValue(W), ["모든 분야에서 가격·접근성 가중치 ↑", "Price weight ↑ everywhere"], ["가격보다 품질 우선 · 가격 가중치 ↓", "Quality over price · price weight ↓"]),
  e("premium", "고급·프리미엄", "Premium", ["비싸도", "가격 상관없", "가격은 상관", "고급", "프리미엄", "럭셔리", "premium", "luxury"], ["play", "stay"], [...allValue(-W), crit("stay", "facility", 3), crit("play", "facility", 3)], ["가격보다 품질·시설 우선", "Quality & facilities over price"], ["고급 시설은 덜 추천", "Less premium options"]),

  // ── 쉴거리 / 공통 분위기
  e("cafe", "카페", "Cafés", ["카페", "커피", "cafe", "café", "coffee"], ["rest"], [cat("rest", 2), sub("rest", "view-cafe"), sub("rest", "nature-cafe")], ["전망·자연 속 카페 우선 추천", "Prioritize view & nature cafés"], ["카페는 덜 추천", "Fewer cafés"]),
  e("view", "전망·경치", "Views", ["전망", /(^|[^리])뷰/, "경치", "풍경", "탁 트인", "통창", "view", "scenery", "vista"], ["rest", "see", "stay"], [...allView(W)], ["쉴거리·볼거리·숙소에서 전망 가중치 ↑", "View weight ↑ for rest, see, stay"], ["전망 가중치 ↓", "View weight ↓"]),
  e("nature", "자연", "Nature", ["자연", "nature", "outdoor"], ["see", "rest"], [...allView(4), cat("see"), sub("rest", "nature-cafe"), sub("stay", "nature-stay")], ["자연경관 중심으로 추천", "Nature-first recommendations"], ["자연보다 도심 시설 우선", "City facilities over nature"]),
  e("quiet", "조용함·여유", "Quiet & calm", ["조용", "한적", "고요", "여유", "잔잔", "아늑", "프라이빗", "quiet", "calm", "peaceful", "private"], ["rest", "see", "stay"], [...allCalm(W), sub("rest", "quiet-cafe")], ["조용함·한적함 가중치 ↑", "Calm weight ↑"], ["조용함 가중치 ↓ (활기찬 곳도 추천)", "Calm weight ↓ (lively places ok)"]),
  e("crowd", "붐빔·혼잡", "Crowds", ["시끄러", "시끄럽", "시끌", "붐비", "혼잡", "복잡한", "복잡하", "사람 많", "사람이 많", "북적", "crowd", "noisy", "busy"], ["rest", "see", "stay"], [...allCalm(-W)], ["활기찬 곳도 추천 · 조용함 가중치 ↓", "Lively places ok · calm weight ↓"], ["혼잡한 곳 회피 · 조용함 가중치 ↑", "Avoid crowds · calm weight ↑"]),
  e("hot-spring", "온천", "Hot springs", ["온천", "hot spring", "onsen"], ["rest"], [sub("rest", "hot-spring", 2), kw("온천", 2), cat("rest")], ["온천을 우선 추천", "Prioritize hot springs"], ["온천은 덜 추천", "Fewer hot springs"]),
  e("sauna", "사우나·찜질", "Sauna", ["사우나", "찜질", "목욕", "sauna", "jjimjil"], ["rest"], [sub("rest", "sauna", 2), sub("rest", "hot-spring")], ["사우나·찜질 우선 추천", "Prioritize saunas"], ["사우나는 덜 추천", "Fewer saunas"]),
  e("spa", "스파·마사지", "Spa & massage", ["스파", "마사지", "spa", "massage"], ["rest"], [sub("rest", "spa", 2), sub("rest", "massage", 2)], ["스파·마사지 우선 추천", "Prioritize spa & massage"], ["스파는 덜 추천", "Fewer spas"]),
  e("healing", "힐링·휴식", "Healing & rest", ["힐링", "치유", "휴식", "쉬고", "쉬는", "쉼", "재충전", "healing", "relax"], ["rest"], [cat("rest", 2), sub("rest", "healing", 2)], ["쉴거리·힐링 공간 비중 ↑", "More healing & rest spots"], ["휴식형 장소 비중 ↓", "Fewer rest spots"]),
  e("facility", "시설·서비스", "Facilities", ["시설 좋", "깨끗", "쾌적", "서비스 좋", "편의시설", "clean", "facilities", "service"], ["rest", "stay"], [crit("rest", "facility", 4), crit("stay", "facility", 4), crit("play", "facility", 4)], ["시설·서비스 가중치 ↑", "Facilities weight ↑"], ["시설보다 자연·분위기 우선", "Nature over facilities"]),

  // ── 즐길거리
  e("outlet", "아웃렛", "Outlets", ["아웃렛", "아울렛", "outlet"], ["play"], [sub("play", "outlet", 2), crit("play", "appeal")], ["프리미엄 아웃렛 우선 추천", "Prioritize premium outlets"], ["아웃렛은 덜 추천", "Fewer outlets"]),
  e("shopping", "쇼핑", "Shopping", ["쇼핑", "백화점", "shopping", "mall"], ["play"], [sub("play", "shopping", 2), cat("play")], ["쇼핑 장소 비중 ↑", "More shopping"], ["쇼핑 장소는 덜 추천", "Less shopping"]),
  e("activity", "액티비티·레저", "Activities", ["액티비티", "레저", "체험", "카트", "서핑", "골프", "자전거", "activity", "leisure", "golf", "surf"], ["play"], [sub("play", "activity", 2), sub("play", "leisure"), sub("play", "sports"), cat("play")], ["액티비티·체험 우선 추천", "Prioritize activities"], ["활동적인 일정은 덜 추천", "Fewer active plans"]),
  e("culture", "전통·문화", "Korean culture", ["문화", "전통", "민속", "한복", "고택", "culture", "traditional"], ["play", "company"], [sub("play", "culture", 2), kw("전통"), sub("see", "history")], ["전통·문화체험 우선 추천", "Prioritize cultural experiences"], ["문화체험은 덜 추천", "Fewer cultural visits"]),
  e("history", "역사", "History", ["역사", "유적", "사적", "성곽", "읍성", "사찰", "절 ", "history", "historic", "temple"], ["see"], [sub("see", "history", 2), kw("역사")], ["역사명소 우선 추천", "Prioritize historic sites"], ["역사명소는 덜 추천", "Fewer historic sites"]),
  e("performance", "공연·축제", "Shows & festivals", ["공연", "축제", "콘서트", "festival", "concert", "show"], ["play"], [sub("play", "performance", 2), sub("play", "festival", 2)], ["공연·축제 우선 추천", "Prioritize shows & festivals"], ["공연·축제는 덜 추천", "Fewer shows"]),

  // ── 볼거리
  e("sea", "바다", "Sea", ["바다", "해변", "해수욕", "해안", "서해", "동해", "갯벌", "바닷", "sea", "beach", "ocean", "coast"], ["see"], [sub("see", "sea", 2), kw("바다"), kw("해변"), sub("stay", "view-stay")], ["바다·해안 경관 우선 추천", "Prioritize the sea"], ["바다는 덜 추천", "Less sea"]),
  e("mountain", "산", "Mountains", [/(^|[\s,])산(이|을|과|에|도|속|길|이나|\s|$)/, "등산", "산행", "산속", "mountain", "hiking"], ["see"], [sub("see", "mountain", 2), kw("산행")], ["산·산행 경관 우선 추천", "Prioritize mountains"], ["산행 일정은 덜 추천", "Fewer mountain plans"]),
  e("lake", "호수", "Lakes", ["호수", "저수지", "호숫", "강변", "lake", "river"], ["see", "rest"], [sub("see", "lake", 2), kw("호수"), sub("rest", "view-cafe")], ["호수·물가 경관 우선 추천", "Prioritize lakes"], ["호수는 덜 추천", "Fewer lakes"]),
  e("forest", "숲", "Forests", ["숲", "나무", "수목원", "소나무", "피톤치드", "forest", "woods", "arboretum"], ["see"], [sub("see", "forest", 2), kw("수목원"), kw("숲")], ["숲·수목원 우선 추천", "Prioritize forests"], ["숲은 덜 추천", "Fewer forests"]),
  e("sunset", "일몰·노을", "Sunsets", ["일몰", "노을", "석양", "해넘이", "해질", "sunset"], ["see"], [kw("일몰", 2), crit("see", "photo", 4), sub("see", "photo")], ["일몰 명소 우선 · 사진 가치 가중치 ↑", "Sunset spots · photo weight ↑"], ["일몰 명소 우선순위 ↓", "Sunsets less prioritized"]),
  e("drive", "드라이브", "Scenic drives", ["드라이브", "drive"], ["see"], [sub("see", "drive", 2), crit("see", "photo", 3)], ["드라이브 코스 우선 추천", "Prioritize scenic drives"], ["드라이브는 덜 추천", "Fewer drives"]),
  e("photo", "사진 명소", "Photo spots", ["사진", "인생샷", "포토", "photo", "picture"], ["see"], [sub("see", "photo", 2), crit("see", "photo")], ["사진 명소 우선 · 사진 가치 가중치 ↑", "Photo spots · photo weight ↑"], ["사진 명소 우선순위 ↓", "Photo spots less prioritized"]),
  e("night", "야경", "Night views", ["야경", "밤 풍경", "night view"], ["see"], [sub("see", "night-view", 2)], ["야경 명소 우선 추천", "Prioritize night views"], ["야경은 덜 추천", "Fewer night views"]),
  e("walk", "산책", "Walks", ["산책", "걷기", "둘레길", "walk", "stroll"], ["see"], [kw("산책", 2), crit("see", "calm", 3)], ["산책하기 좋은 곳 우선 추천", "Prioritize walks"], ["걷는 일정은 덜 추천", "Fewer walks"]),

  // ── 머물거리
  e("stay", "숙박", "Overnight stays", ["숙소", "숙박", "1박", "하룻밤", "호캉스", "stay", "overnight"], ["stay"], [cat("stay", 2)], ["숙박 장소 비중 ↑", "More stays"], ["당일 위주 · 숙박 비중 ↓", "Day trips · fewer stays"]),
  e("hanok", "한옥", "Hanok", ["한옥", "hanok"], ["stay", "company"], [sub("stay", "hanok", 2), kw("한옥")], ["한옥 숙소 우선 추천", "Prioritize hanok stays"], ["한옥은 덜 추천", "Fewer hanok stays"]),
  e("resort", "호텔·리조트", "Hotels & resorts", ["호텔", "리조트", "hotel", "resort"], ["stay"], [sub("stay", "hotel", 2), sub("stay", "resort", 2)], ["호텔·리조트 우선 추천", "Prioritize hotels & resorts"], ["호텔·리조트는 덜 추천", "Fewer hotels"]),
  e("pension", "펜션·풀빌라", "Pensions & villas", ["펜션", "풀빌라", "독채", "pension", "villa"], ["stay"], [sub("stay", "pension", 2), sub("stay", "pool-villa", 2)], ["펜션·풀빌라 우선 추천", "Prioritize pensions & villas"], ["펜션은 덜 추천", "Fewer pensions"]),

  // ── 동행
  e("couple", "부부·데이트", "Couple", ["아내", "와이프", "남편", "부부", "데이트", "둘이", "wife", "husband", "couple", "date"], ["company"], [crit("eat", "mood", 2), ...allCalm(2)], ["부부 동행 기준 · 분위기·조용함 소폭 ↑", "Couple trips · mood & calm slightly ↑"], ["부부 일정 기준 해제", "Not couple-focused"]),
  e("foreigner", "외국인 손님", "Foreign guests", ["외국인", "해외 손님", "외국 손님", "바이어", "외국에서 온", "foreign", "overseas", "guests from abroad"], ["company"], [sub("eat", "for-foreigners", 2), sub("play", "culture", 2), kw("외국인")], ["외국인 손님에게 소개하기 좋은 곳 우선", "Prioritize places for foreign guests"], ["외국인 대상 장소 우선순위 ↓", "Foreign-guest places less prioritized"]),
  e("family", "가족", "Family", ["가족", /아이(들|랑|와|가|s)/, "애들", "부모님", "family", "kids", "parents"], ["company"], [crit("play", "facility", 3), crit("stay", "facility", 3)], ["가족 동행 · 시설·편의성 가중치 ↑", "Family · facilities weight ↑"], ["가족 동행 기준 해제", "Not family-focused"]),
];

/** 지역 사전: 충남 시·군 + 시·도 + 대표 지명 */
type RegionEntry = { pattern: Pattern; sido: string; sigungu?: string; label: string };
const REGION_LEXICON: RegionEntry[] = [
  ...(REGIONS.find((r) => r.key === "충남")?.sigungu ?? []).map((g) => {
    const stem = g.key.replace(/[시군구]$/, "");
    // '예산'은 일반 명사(budget)와 겹치므로 지명 문맥에서만 인식
    const pattern: Pattern = stem === "예산" ? /예산군|예산(에|에서|으로)\s?(여행|가|놀러)/ : stem;
    return { pattern, sido: "충남", sigungu: g.key, label: g.key };
  }),
  ...REGIONS.filter((r) => r.key !== "충남").map((r) => ({ pattern: r.key as Pattern, sido: r.key, label: r.key })),
  { pattern: "충청", sido: "충남", label: "충청" },
  { pattern: "안면도", sido: "충남", sigungu: "태안군", label: "안면도" },
  { pattern: "유량동", sido: "충남", sigungu: "천안시", label: "천안 유량동" },
  { pattern: "온양", sido: "충남", sigungu: "아산시", label: "온양" },
  { pattern: "병천", sido: "충남", sigungu: "천안시", label: "병천" },
  { pattern: "강릉", sido: "강원", label: "강릉" },
  { pattern: "속초", sido: "강원", label: "속초" },
  { pattern: "양양", sido: "강원", label: "양양" },
  { pattern: "경주", sido: "경북", label: "경주" },
  { pattern: "안동", sido: "경북", label: "안동" },
  { pattern: "여수", sido: "전남", label: "여수" },
  { pattern: "순천", sido: "전남", label: "순천" },
  { pattern: "전주", sido: "전북", label: "전주" },
  { pattern: "통영", sido: "경남", label: "통영" },
  { pattern: "거제", sido: "경남", label: "거제" },
  { pattern: "서귀포", sido: "제주", label: "서귀포" },
  { pattern: "가평", sido: "경기", label: "가평" },
];

const NEGATION = /싫|별로|안\s?좋|않|없었으면|피하|피해|말고|제외|빼고|질색|불편|최악|지겨|짜증|hate|dislike|don't like|do not like|avoid|not into|never/i;
const NEGATION_BEFORE = /hate|dislike|don't like|do not like|avoid|not into|no more/i;
const POSITIVE = /좋|최고|사랑|즐겨|즐기|선호|원해|가고\s?싶|하고\s?싶|보고\s?싶|싶어|끌려|반했|love|like|prefer|enjoy|want/i;
const STRONG = /정말|진짜|너무|아주|엄청|완전|최고|제일|가장|무조건|특히|꼭|really|love|absolutely|especially|most/i;

/**
 * 표현 하나의 방향 판단: 표현 뒤에서 가장 가까운 긍정 서술어(좋아, 싶어 …)까지를 범위로 보고
 * 그 안에 부정 표현이 있으면 '피함'으로 본다. 긍정 서술어가 없으면 절 끝까지 본다.
 * 예) "어죽집이 정말 좋았어 줄 서는 유명한 집은 별로야" → 어죽(좋아함) · 유명 맛집(피함)
 *     "시끄럽지 않은 곳이 좋아" → 붐빔(피함)
 */
function polarity(clause: string, matched: string): { negative: boolean; strong: boolean } {
  const idx = clause.toLowerCase().indexOf(matched.toLowerCase());
  const start = idx < 0 ? 0 : idx + matched.length;
  const after = clause.slice(start);
  const pos = after.match(POSITIVE);
  const windowText = pos && pos.index !== undefined ? after.slice(0, pos.index + pos[0].length) : after;
  const before = clause.slice(Math.max(0, (idx < 0 ? 0 : idx) - 8), idx < 0 ? 0 : idx);
  const negative = NEGATION.test(windowText) || NEGATION_BEFORE.test(clause.slice(0, Math.max(0, idx)));
  const strong = STRONG.test(windowText) || STRONG.test(before);
  return { negative, strong };
}

function splitClauses(text: string): string[] {
  return text
    .split(/[.!?\n;·•]+|,|그리고|하지만|그런데|그러나|반면|but |and also|however/i)
    .flatMap((c) => c.split(/(?<=[가-힣])(?:지만|는데|고서|면서도)\s/))
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

function findPattern(clause: string, patterns: Pattern[]): string | null {
  const lower = clause.toLowerCase();
  for (const p of patterns) {
    if (typeof p === "string") {
      if (lower.includes(p.toLowerCase())) return p.trim();
    } else {
      const m = clause.match(p);
      if (m) return m[0].trim();
    }
  }
  return null;
}

function scale(effects: Effect[], factor: number): Effect[] {
  return effects.map((x) => ({ ...x, delta: Math.round(x.delta * factor * 10) / 10 }));
}

export function analyze(text: string): Insight {
  const byId = new Map<string, Finding>();
  const unmatched: string[] = [];

  for (const clause of splitClauses(text)) {
    let hit = false;

    for (const entry of LEXICON) {
      const m = findPattern(clause, entry.patterns);
      if (!m) continue;
      hit = true;
      const { negative, strong } = polarity(clause, m);
      const factor = (negative ? -1 : 1) * (strong ? 1.5 : 1);
      const prev = byId.get(entry.id);
      // 같은 개념이 여러 번 나오면 마지막 표현(가장 최근 생각)을 따른다
      byId.set(entry.id, {
        id: entry.id,
        label: entry.label,
        positive: !negative,
        strong: strong || Boolean(prev?.strong && prev.positive === !negative),
        matched: m,
        explain: negative ? entry.dislike : entry.like,
        topics: entry.topics,
        effects: scale(entry.effects, factor),
      });
    }

    for (const r of REGION_LEXICON) {
      const m = findPattern(clause, [r.pattern]);
      if (!m) continue;
      hit = true;
      const { negative, strong } = polarity(clause, m);
      const id = `region:${r.sido}:${r.sigungu ?? ""}`;
      const name = r.sigungu ? `${r.sido} ${r.sigungu}` : r.sido;
      byId.set(id, {
        id,
        label: { ko: r.label, en: r.label },
        positive: !negative,
        strong,
        matched: m,
        explain: negative
          ? { ko: `${name} 지역은 덜 추천`, en: `Fewer places in ${name}` }
          : { ko: `${name} 지역 장소를 우선 추천`, en: `Prioritize places in ${name}` },
        topics: ["region"],
        effects: [{ kind: "region", sido: r.sido, sigungu: r.sigungu, delta: (negative ? -1 : 1) * (strong ? 1.5 : 1) }],
      });
    }

    if (!hit && clause.replace(/\s/g, "").length >= 2) unmatched.push(clause);
  }

  return { findings: [...byId.values()], unmatched };
}

/** 다음에 물어볼 질문 — 아직 입력이 적은 주제를 우선 */
export const QUESTIONS: { topic: Topic; q: Text; examples: Text[] }[] = [
  {
    topic: "eat",
    q: { ko: "가장 기억에 남는 음식이나 식당은 어떤 곳이었나요?", en: "What food or restaurant do you remember most?" },
    examples: [{ ko: "외곽의 허름한 어죽집이 정말 좋았어", en: "I loved a humble eojuk place on the outskirts" }, { ko: "줄 서는 유명한 집은 별로야", en: "I don't like famous places with long lines" }],
  },
  {
    topic: "rest",
    q: { ko: "쉬고 싶을 때 어떤 풍경이나 공간이 떠오르세요?", en: "When you want to rest, what place comes to mind?" },
    examples: [{ ko: "호수가 보이는 조용한 카페", en: "A quiet café overlooking a lake" }, { ko: "아내와 온천 가는 걸 제일 좋아해", en: "My wife and I love hot springs most" }],
  },
  {
    topic: "see",
    q: { ko: "사진으로 남기고 싶은 풍경은 바다, 산, 호수 중 어디에 가깝나요?", en: "Which scenery would you photograph: sea, mountains or lakes?" },
    examples: [{ ko: "서해 바다 일몰을 보며 드라이브하고 싶어", en: "I want a drive watching the West Sea sunset" }, { ko: "사람 많은 관광지는 피하고 싶어", en: "I want to avoid crowded tourist spots" }],
  },
  {
    topic: "play",
    q: { ko: "주말에 함께 하면 즐거운 일은 무엇인가요?", en: "What is fun to do together on weekends?" },
    examples: [{ ko: "프리미엄 아웃렛 쇼핑", en: "Premium outlet shopping" }, { ko: "외국인 손님에게 한국 전통문화를 보여주고 싶어", en: "I want to show foreign guests Korean traditional culture" }],
  },
  {
    topic: "stay",
    q: { ko: "숙소를 고를 때 가장 중요하게 보는 것은 무엇인가요?", en: "What matters most when choosing where to stay?" },
    examples: [{ ko: "객실에서 바다가 보이는 조용한 리조트", en: "A quiet resort with a sea view from the room" }, { ko: "한옥 독채", en: "A private hanok" }],
  },
  {
    topic: "region",
    q: { ko: "요즘 자주 가거나 가보고 싶은 지역이 있나요?", en: "Any regions you visit often or want to visit?" },
    examples: [{ ko: "천안 아산 근처가 편해", en: "Near Cheonan and Asan is easy for me" }, { ko: "태안 안면도에 자주 가", en: "I often go to Anmyeondo in Taean" }],
  },
  {
    topic: "company",
    q: { ko: "주로 누구와 함께 다니시나요? 피하고 싶은 장소 유형도 알려 주세요.", en: "Who do you usually travel with? Anything you'd rather avoid?" },
    examples: [{ ko: "주로 아내와 둘이 다녀", en: "Mostly with my wife" }, { ko: "시끄럽고 복잡한 곳은 싫어", en: "I dislike noisy, crowded places" }],
  },
];

// ── 3차: AI 해석 결과를 같은 사전(LEXICON)으로 변환하기 위한 공개 함수
// AI는 개념 id·방향·강조 여부만 고르고, 실제 가중치 효과는 항상 이 사전에서 결정된다.

/** AI에게 알려줄 개념 목록 (id + 한국어 이름) */
export const CONCEPTS: { id: string; label: string }[] = LEXICON.map((x) => ({ id: x.id, label: x.label.ko }));

/** AI가 고를 수 있는 지역 (시·도 / 충남 시·군) */
export const REGION_CHOICES: { sido: string; sigungu?: string; label: string }[] = [
  ...REGIONS.map((r) => ({ sido: r.key, label: r.key })),
  ...(REGIONS.find((r) => r.key === "충남")?.sigungu ?? []).map((g) => ({ sido: "충남", sigungu: g.key, label: `충남 ${g.key}` })),
];

export function conceptFinding(id: string, negative: boolean, strong: boolean, matched: string): Finding | null {
  const entry = LEXICON.find((x) => x.id === id);
  if (!entry) return null;
  return {
    id: entry.id,
    label: entry.label,
    positive: !negative,
    strong,
    matched: matched.slice(0, 60),
    explain: negative ? entry.dislike : entry.like,
    topics: entry.topics,
    effects: scale(entry.effects, (negative ? -1 : 1) * (strong ? 1.5 : 1)),
  };
}

export function regionFinding(sido: string, sigungu: string | undefined, negative: boolean, strong: boolean, matched: string): Finding | null {
  const ok = REGION_CHOICES.some((r) => r.sido === sido && (r.sigungu ?? undefined) === (sigungu || undefined));
  if (!ok) return null;
  const name = sigungu ? `${sido} ${sigungu}` : sido;
  return {
    id: `region:${sido}:${sigungu ?? ""}`,
    label: { ko: name, en: name },
    positive: !negative,
    strong,
    matched: matched.slice(0, 60),
    explain: negative ? { ko: `${name} 지역은 덜 추천`, en: `Fewer places in ${name}` } : { ko: `${name} 지역 장소를 우선 추천`, en: `Prioritize places in ${name}` },
    topics: ["region"],
    effects: [{ kind: "region", sido, sigungu: sigungu || undefined, delta: (negative ? -1 : 1) * (strong ? 1.5 : 1) }],
  };
}
