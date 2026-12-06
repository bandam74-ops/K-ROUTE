import type { CategoryKey, Text } from "./types";

export type Subcategory = { key: string; label: Text };

export type Category = {
  key: CategoryKey;
  code: string; // EAT, REST ...
  label: Text;
  tagline: Text;
  icon: string;
  /** 사진이 없을 때 카드에 쓰는 그라데이션 */
  gradient: string;
  subcategories: Subcategory[];
};

const s = (key: string, ko: string, en: string): Subcategory => ({ key, label: { ko, en } });

export const CATEGORIES: Category[] = [
  {
    key: "eat",
    code: "EAT",
    label: { ko: "먹거리", en: "Eat" },
    tagline: { ko: "한 가지 메뉴에 진심인 곳", en: "Places devoted to a single dish" },
    icon: "🍲",
    gradient: "from-[#7a4a2a] via-[#a8673a] to-[#d9a066]",
    subcategories: [
      s("single-menu", "단일 메뉴 전문점", "Single-dish specialists"),
      s("old-local", "지역 노포", "Old local eateries"),
      s("eojuk", "어죽", "Eojuk (fish porridge)"),
      s("samgyeopsal", "삼겹살", "Samgyeopsal"),
      s("local-food", "향토음식", "Regional cuisine"),
      s("hidden", "숨은 맛집", "Hidden gems"),
      s("for-foreigners", "외국인 추천 맛집", "Great for foreign guests"),
      s("vip", "VIP 접대 음식점", "VIP dining"),
    ],
  },
  {
    key: "rest",
    code: "REST",
    label: { ko: "쉴거리", en: "Rest" },
    tagline: { ko: "전망과 고요함이 있는 휴식", en: "Calm, with a view" },
    icon: "☕",
    gradient: "from-[#2f5d50] via-[#4f8a77] to-[#9cc5a8]",
    subcategories: [
      s("view-cafe", "전망 좋은 카페", "Cafés with a view"),
      s("nature-cafe", "자연 속 카페", "Cafés in nature"),
      s("quiet-cafe", "조용한 카페", "Quiet cafés"),
      s("sauna", "사우나", "Sauna"),
      s("hot-spring", "온천", "Hot springs"),
      s("spa", "스파", "Spa"),
      s("massage", "마사지", "Massage"),
      s("healing", "힐링센터", "Healing centers"),
    ],
  },
  {
    key: "play",
    code: "PLAY",
    label: { ko: "즐길거리", en: "Play" },
    tagline: { ko: "쇼핑과 새로운 경험", en: "Shopping & new experiences" },
    icon: "🛍️",
    gradient: "from-[#3b3a6b] via-[#5f5b9a] to-[#b6a6d6]",
    subcategories: [
      s("outlet", "프리미엄 아웃렛", "Premium outlets"),
      s("shopping", "쇼핑", "Shopping"),
      s("activity", "액티비티", "Activities"),
      s("leisure", "레저", "Leisure"),
      s("sports", "스포츠", "Sports"),
      s("performance", "공연", "Performances"),
      s("culture", "문화체험", "Cultural experiences"),
      s("festival", "축제", "Festivals"),
    ],
  },
  {
    key: "see",
    code: "SEE",
    label: { ko: "볼거리", en: "See" },
    tagline: { ko: "자연이 주는 감동", en: "Moved by nature" },
    icon: "🏞️",
    gradient: "from-[#1f4e6b] via-[#3f7fa0] to-[#a9d2df]",
    subcategories: [
      s("nature", "자연경관", "Natural scenery"),
      s("mountain", "산", "Mountains"),
      s("sea", "바다", "Sea"),
      s("lake", "호수", "Lakes"),
      s("forest", "숲", "Forests"),
      s("history", "역사명소", "Historic sites"),
      s("night-view", "야경", "Night views"),
      s("drive", "드라이브", "Scenic drives"),
      s("photo", "사진 명소", "Photo spots"),
    ],
  },
  {
    key: "stay",
    code: "STAY",
    label: { ko: "머물거리", en: "Stay" },
    tagline: { ko: "머무는 것 자체가 휴식", en: "Where staying is resting" },
    icon: "🏡",
    gradient: "from-[#5a4632] via-[#8a7155] to-[#d8c3a0]",
    subcategories: [
      s("hotel", "호텔", "Hotels"),
      s("resort", "리조트", "Resorts"),
      s("pool-villa", "풀빌라", "Pool villas"),
      s("pension", "펜션", "Pensions"),
      s("hanok", "한옥", "Hanok stays"),
      s("nature-stay", "자연 속 숙소", "Stays in nature"),
      s("view-stay", "전망 좋은 숙박시설", "Stays with a view"),
    ],
  },
];

export const ROUTE_THEMES: Subcategory[] = [
  s("couple", "부부 데이트", "Couple's date"),
  s("family", "가족 여행", "Family trip"),
  s("foreigner", "외국인 관광", "Foreign guests"),
  s("vip", "VIP 접대", "VIP hosting"),
  s("half-day", "반나절 여행", "Half-day trip"),
  s("day", "당일 여행", "Day trip"),
  s("overnight", "숙박 여행", "Overnight trip"),
];

export function getCategory(key: string): Category | undefined {
  return CATEGORIES.find((c) => c.key === key);
}

export function subLabel(cat: Category, key: string): Text | undefined {
  return cat.subcategories.find((x) => x.key === key)?.label;
}
