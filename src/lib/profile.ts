import type { CategoryKey, Text } from "./types";

export type Criterion = { key: string; label: Text; weight: number };

export type CategoryTaste = {
  /** 취향 서술 (MY STYLE 화면 표시용) */
  statements: Text[];
  criteria: Criterion[];
  /** true = 사용자 대화에서 직접 확인된 가중치, false = K-ROUTE 제안값(확인 필요) */
  confirmed: boolean;
};

export type TasteProfile = Record<CategoryKey, CategoryTaste>;

const c = (key: string, ko: string, en: string, weight: number): Criterion => ({
  key,
  label: { ko, en },
  weight,
});

/**
 * 기본 사용자 취향 프로필 (프롬프트 04항).
 * 2차 개발에서 DB(user_taste_profile)로 이전되고 MY STYLE에서 수정 가능해진다.
 */
export const DEFAULT_PROFILE: TasteProfile = {
  eat: {
    confirmed: true,
    statements: [
      { ko: "여러 메뉴보다 단일 품목에 독보적인 전문점을 선호", en: "Prefers single-dish specialists over broad menus" },
      { ko: "천안 유량동 같은 외곽의 소박하고 정감 있는 맛집", en: "Humble, warm eateries on the outskirts (e.g. Yuryang-dong, Cheonan)" },
      { ko: "어죽, 삼겹살, 지역 향토음식, 숨은 맛집", en: "Eojuk, samgyeopsal, regional cuisine, hidden gems" },
      { ko: "유명세·인테리어보다 음식의 맛과 전문성", en: "Taste and craft over fame or interior" },
    ],
    criteria: [
      c("taste", "음식의 맛과 전문성", "Taste & expertise", 50),
      c("trust", "방문객 평가 및 신뢰도", "Visitor reviews & trust", 25),
      c("mood", "분위기", "Atmosphere", 15),
      c("value", "가격 및 접근성", "Price & access", 10),
    ],
  },
  rest: {
    confirmed: true,
    statements: [
      { ko: "자연을 좋아하며 장소에서 바라보는 전망을 최우선", en: "Loves nature; the view comes first" },
      { ko: "혼잡한 곳보다 조용하고 잔잔한 공간", en: "Quiet, gentle spaces over crowds" },
      { ko: "바다·산·호수·숲이 보이는 카페", en: "Cafés overlooking sea, mountains, lakes or forest" },
      { ko: "아산의 온천·사우나, 태안의 힐링센터", en: "Asan's hot springs & saunas, Taean's healing centers" },
    ],
    criteria: [
      c("view", "자연경관 및 전망", "Scenery & view", 50),
      c("calm", "조용함과 여유", "Calm & ease", 30),
      c("facility", "시설 및 서비스", "Facilities & service", 10),
      c("value", "가격 및 접근성", "Price & access", 10),
    ],
  },
  play: {
    confirmed: true,
    statements: [
      { ko: "프리미엄 아웃렛 및 쇼핑", en: "Premium outlets and shopping" },
      { ko: "부부가 함께 즐기는 액티비티와 특별한 체험", en: "Activities and special experiences for couples" },
      { ko: "외국인 손님에게 소개할 수 있는 한국 문화체험", en: "Korean cultural experiences to share with foreign guests" },
    ],
    criteria: [
      c("appeal", "쇼핑 및 체험의 매력", "Shopping & experience appeal", 40),
      c("setting", "공간 및 주변 환경", "Space & surroundings", 30),
      c("facility", "시설 및 편의성", "Facilities & convenience", 20),
      c("value", "가격 및 접근성", "Price & access", 10),
    ],
  },
  see: {
    confirmed: false,
    statements: [
      { ko: "인공 시설보다 아름다운 자연", en: "Natural beauty over man-made attractions" },
      { ko: "바다·산·호수·숲·일몰", en: "Sea, mountains, lakes, forests, sunsets" },
      { ko: "전망 좋은 드라이브 코스, 사진으로 남기고 싶은 장소", en: "Scenic drives and photo-worthy places" },
    ],
    criteria: [
      c("scenery", "자연경관의 아름다움", "Natural beauty", 50),
      c("calm", "한적함", "Tranquility", 20),
      c("photo", "사진·드라이브 가치", "Photo & drive value", 20),
      c("value", "접근성", "Access", 10),
    ],
  },
  stay: {
    confirmed: false,
    statements: [
      { ko: "객실에서 바라보는 전망", en: "The view from the room" },
      { ko: "조용하고 쾌적한 숙박 환경", en: "Quiet, pleasant surroundings" },
      { ko: "부부 여행·외국인 손님 접대에 적합", en: "Suited to couples and hosting foreign guests" },
    ],
    criteria: [
      c("view", "객실 전망", "Room view", 40),
      c("calm", "조용함과 쾌적함", "Quiet & comfort", 30),
      c("facility", "시설 및 서비스", "Facilities & service", 20),
      c("value", "가격 및 접근성", "Price & access", 10),
    ],
  },
};
