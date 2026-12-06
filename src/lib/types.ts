export type Locale = "ko" | "en";

/** 한·영 병기 텍스트 */
export type Text = { ko: string; en: string };

export type CategoryKey = "eat" | "rest" | "play" | "see" | "stay";

/**
 * 데이터 신뢰 상태 — 실제 정보와 예시 정보를 명확히 구분하기 위한 필드.
 * - sample:     화면 구성을 보여주기 위한 가상의 예시 데이터 (실존 장소 아님)
 * - unverified: 실존하는 공공 명소이지만 영업시간·요금 등 세부 정보는 아직 검증 전
 * - verified:   관리자 또는 공식 출처로 확인 완료 (확인 날짜·출처 필수)
 */
export type DataStatus = "sample" | "unverified" | "verified";

export type Source = { label: string; url?: string };

export type Place = {
  id: string;
  status: DataStatus;
  category: CategoryKey;
  /** categories.ts 의 세부 카테고리 key */
  subcategories: string[];
  name: Text;
  region: { sido: string; sigungu: string };
  address?: string;
  coords?: { lat: number; lng: number };
  summary: Text;
  /** 추천 이유 (사용자 취향과 연결된 설명) */
  reason: Text;
  menu?: Text;
  price?: Text;
  hours?: Text;
  closed?: Text;
  phone?: string;
  parking?: Text;
  reservation?: Text;
  website?: string;
  /**
   * 취향 적합도 산출용 속성값 (0~100). null = 아직 평가되지 않음 → 산출에서 제외.
   * 키는 profile.ts 의 카테고리별 criteria key 와 일치해야 한다.
   */
  attributes: Record<string, number | null>;
  /** 실제 방문객 평점 — 외부 출처가 있을 때만 채운다. 취향 적합도와 별개. */
  visitorRating?: { score: number; count: number; source: Source } | null;
  tags: Text[];
  sources: Source[];
  /** 정보 최종 확인 날짜 (YYYY-MM-DD). 미확인이면 null */
  verifiedAt: string | null;
  /** 등록된 사진 (2차: 관리자 업로드, 사용 권한 정보 필수) */
  photos?: PhotoMeta[];
};

export type PhotoMeta = { id: string; license: string; credit: string; sourceUrl: string };

/** 세부 카테고리 (2차부터 DB에서 관리) */
export type SubcategoryRow = { category: CategoryKey; key: string; label: Text; sort: number };

export type SessionUser = { id: string; name: string; email: string | null; role: "user" | "admin" };
