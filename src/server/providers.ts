import "server-only";
import type { CategoryKey } from "@/lib/types";

/**
 * 외부 장소 검색 연동 (3차). 모두 서버에서만 호출하며 API 키는 서버 환경변수에만 둔다.
 * 키가 없으면 해당 기능은 "설정 필요"로 표시되고 호출하지 않는다 (가짜 결과를 만들지 않음).
 *
 * - TourAPI (한국관광공사, 공공데이터포털)  TOURAPI_SERVICE_KEY
 * - 카카오 로컬 키워드 검색                  KAKAO_REST_API_KEY (없으면 KAKAO_CLIENT_ID 사용 — 같은 REST API 키)
 * - 네이버 지역 검색                         NAVER_SEARCH_CLIENT_ID / NAVER_SEARCH_CLIENT_SECRET
 */

export type ProviderKey = "tourapi" | "kakao" | "naver";

export type ExternalPlace = {
  source: ProviderKey;
  externalId: string;
  name: string;
  category: CategoryKey | null;
  sourceCategory: string;
  address: string;
  sido: string;
  sigungu: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  url: string;
  imageUrl: string;
  /** 이미지 사용 조건 (TourAPI 공공누리 유형만 기록, 그 외 빈 값 = 사용 불가) */
  imageLicense: string;
};

export const PROVIDER_INFO: Record<ProviderKey, { label: string; env: string }> = {
  tourapi: { label: "한국관광공사 TourAPI", env: "TOURAPI_SERVICE_KEY" },
  kakao: { label: "카카오 장소 검색", env: "KAKAO_REST_API_KEY" },
  naver: { label: "네이버 지역 검색", env: "NAVER_SEARCH_CLIENT_ID · NAVER_SEARCH_CLIENT_SECRET" },
};

const kakaoKey = () => process.env.KAKAO_REST_API_KEY || process.env.KAKAO_CLIENT_ID || "";

export function providerConfigured(p: ProviderKey): boolean {
  if (p === "tourapi") return Boolean(process.env.TOURAPI_SERVICE_KEY);
  if (p === "kakao") return Boolean(kakaoKey());
  return Boolean(process.env.NAVER_SEARCH_CLIENT_ID && process.env.NAVER_SEARCH_CLIENT_SECRET);
}

// ── 주소 → 시·도 / 시·군·구
const SIDO: Record<string, string> = {
  서울특별시: "서울", 서울시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천", 광주광역시: "광주",
  대전광역시: "대전", 울산광역시: "울산", 세종특별자치시: "세종", 경기도: "경기", 강원특별자치도: "강원", 강원도: "강원",
  충청북도: "충북", 충청남도: "충남", 전북특별자치도: "전북", 전라북도: "전북", 전라남도: "전남", 경상북도: "경북",
  경상남도: "경남", 제주특별자치도: "제주", 제주도: "제주",
};
const SHORT = new Set(["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"]);

export function parseRegion(address: string): { sido: string; sigungu: string } {
  const t = address.trim().split(/\s+/);
  const first = t[0] ?? "";
  const sido = SIDO[first] ?? (SHORT.has(first) ? first : "");
  if (!sido) return { sido: "", sigungu: "" };
  const second = t[1] ?? "";
  const sigungu = /[시군구]$/.test(second) ? second : sido === "세종" ? "세종시" : "";
  return { sido, sigungu };
}

const inKorea = (lat: number, lng: number) => lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132;
const coord = (lat: unknown, lng: unknown) => {
  const a = Number(lat), b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && inKorea(a, b) ? { lat: a, lng: b } : { lat: null, lng: null };
};
const stripTags = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} 응답 오류 ${res.status}`);
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("json")) {
    // TourAPI는 인증키 오류 시 XML을 돌려준다
    const body = (await res.text()).slice(0, 300);
    throw new Error(`${new URL(url).host} 응답 형식 오류 (인증키를 확인하세요): ${stripTags(body).slice(0, 120)}`);
  }
  return res.json();
}

// ── TourAPI (KorService2)
const TOUR_TYPE: Record<string, { cat: CategoryKey | null; label: string }> = {
  "12": { cat: "see", label: "관광지" },
  "14": { cat: "see", label: "문화시설" },
  "15": { cat: "play", label: "축제·공연·행사" },
  "25": { cat: null, label: "여행코스" },
  "28": { cat: "play", label: "레포츠" },
  "32": { cat: "stay", label: "숙박" },
  "38": { cat: "play", label: "쇼핑" },
  "39": { cat: "eat", label: "음식점" },
};
const TOUR_LICENSE: Record<string, string> = {
  Type1: "공공누리 제1유형 (출처표시)",
  Type3: "공공누리 제3유형 (출처표시·변경금지)",
};

type TourItem = { contentid: string; contenttypeid: string; title: string; addr1?: string; addr2?: string; mapx?: string; mapy?: string; tel?: string; firstimage?: string; cpyrhtDivCd?: string };

async function searchTour(keyword: string): Promise<ExternalPlace[]> {
  const u = new URL("https://apis.data.go.kr/B551011/KorService2/searchKeyword2");
  u.searchParams.set("serviceKey", process.env.TOURAPI_SERVICE_KEY!);
  u.searchParams.set("MobileOS", "ETC");
  u.searchParams.set("MobileApp", "KROUTE");
  u.searchParams.set("_type", "json");
  u.searchParams.set("keyword", keyword);
  u.searchParams.set("numOfRows", "20");
  u.searchParams.set("pageNo", "1");
  u.searchParams.set("arrange", "A");
  const data = (await getJson(u.toString())) as { response?: { header?: { resultCode?: string; resultMsg?: string }; body?: { items?: { item?: TourItem[] | TourItem } | "" } } };
  const header = data.response?.header;
  if (header?.resultCode && header.resultCode !== "0000") throw new Error(`TourAPI 오류: ${header.resultMsg ?? header.resultCode}`);
  const items = data.response?.body?.items;
  const list = !items ? [] : Array.isArray(items.item) ? items.item : items.item ? [items.item] : [];
  return list.map((it) => {
    const address = [it.addr1, it.addr2].filter(Boolean).join(" ").trim();
    const t = TOUR_TYPE[it.contenttypeid] ?? { cat: null, label: `유형 ${it.contenttypeid}` };
    const lic = TOUR_LICENSE[it.cpyrhtDivCd ?? ""] ?? "";
    return {
      source: "tourapi" as const,
      externalId: String(it.contentid),
      name: it.title,
      category: t.cat,
      sourceCategory: t.label,
      address,
      ...parseRegion(address),
      ...coord(it.mapy, it.mapx),
      phone: stripTags(it.tel ?? "").slice(0, 40),
      url: `https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=${encodeURIComponent(it.contentid)}`,
      imageUrl: lic && it.firstimage ? it.firstimage.replace(/^http:/, "https:") : "",
      imageLicense: lic && it.firstimage ? lic : "",
    };
  });
}

// ── 카카오 로컬
type KakaoDoc = { id: string; place_name: string; category_name: string; category_group_code: string; phone: string; address_name: string; road_address_name: string; x: string; y: string; place_url: string };
const KAKAO_GROUP: Record<string, CategoryKey> = { FD6: "eat", CE7: "rest", AT4: "see", AD5: "stay", CT1: "see" };

function guessCategory(text: string): CategoryKey | null {
  if (/온천|스파|찜질|사우나|마사지|카페/.test(text)) return "rest";
  if (/음식점|식당|맛집/.test(text)) return "eat";
  if (/숙박|호텔|펜션|리조트|모텔|캠핑/.test(text)) return "stay";
  if (/아웃렛|쇼핑|백화점|레저|테마파크|체험|골프/.test(text)) return "play";
  if (/관광|명소|공원|해수욕장|박물관|사찰|산|호수|수목원|여행/.test(text)) return "see";
  return null;
}

async function searchKakao(keyword: string): Promise<ExternalPlace[]> {
  const u = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
  u.searchParams.set("query", keyword);
  u.searchParams.set("size", "15");
  const data = (await getJson(u.toString(), { Authorization: `KakaoAK ${kakaoKey()}` })) as { documents?: KakaoDoc[] };
  return (data.documents ?? []).map((d) => {
    const address = d.road_address_name || d.address_name;
    return {
      source: "kakao" as const,
      externalId: d.id,
      name: d.place_name,
      category: KAKAO_GROUP[d.category_group_code] ?? guessCategory(d.category_name),
      sourceCategory: d.category_name,
      address,
      ...parseRegion(d.address_name || address),
      ...coord(d.y, d.x),
      phone: d.phone,
      url: d.place_url.replace(/^http:/, "https:"),
      imageUrl: "",
      imageLicense: "",
    };
  });
}

// ── 네이버 지역 검색 (최대 5건)
type NaverItem = { title: string; link: string; category: string; telephone: string; address: string; roadAddress: string; mapx: string; mapy: string };

async function searchNaver(keyword: string): Promise<ExternalPlace[]> {
  const u = new URL("https://openapi.naver.com/v1/search/local.json");
  u.searchParams.set("query", keyword);
  u.searchParams.set("display", "5");
  const data = (await getJson(u.toString(), {
    "X-Naver-Client-Id": process.env.NAVER_SEARCH_CLIENT_ID!,
    "X-Naver-Client-Secret": process.env.NAVER_SEARCH_CLIENT_SECRET!,
  })) as { items?: NaverItem[] };
  return (data.items ?? []).map((it) => {
    const name = stripTags(it.title);
    const address = it.roadAddress || it.address;
    // 현재 응답의 mapx/mapy는 WGS84 경위도 × 10^7 정수
    const c = coord(Number(it.mapy) / 1e7, Number(it.mapx) / 1e7);
    return {
      source: "naver" as const,
      externalId: `${name}|${it.address || address}`.slice(0, 200),
      name,
      category: guessCategory(it.category),
      sourceCategory: it.category,
      address,
      ...parseRegion(it.address || address),
      ...c,
      phone: it.telephone,
      url: it.link && /^https?:/.test(it.link) ? it.link : `https://map.naver.com/p/search/${encodeURIComponent(name)}`,
      imageUrl: "",
      imageLicense: "",
    };
  });
}

export async function searchProvider(p: ProviderKey, keyword: string): Promise<ExternalPlace[]> {
  if (!providerConfigured(p)) throw new Error(`${PROVIDER_INFO[p].label}: 환경변수 ${PROVIDER_INFO[p].env} 설정 필요`);
  if (p === "tourapi") return searchTour(keyword);
  if (p === "kakao") return searchKakao(keyword);
  return searchNaver(keyword);
}

// ── 중복 판단
export function normalizeName(s: string): string {
  return s.toLowerCase().replace(/\[예시\]|\(.*?\)|본점|지점|점$/g, "").replace(/[^0-9a-z가-힣]/g, "");
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 공공누리 이미지 가져오기 — TourAPI 이미지 도메인만 허용, 4MB·형식 확인 */
export async function fetchLicensedImage(url: string): Promise<{ mime: string; bytes: Buffer } | null> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !/(^|\.)visitkorea\.or\.kr$/.test(u.hostname)) return null;
  const res = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0 || buf.length > 4 * 1024 * 1024) return null;
  const mime =
    buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf.subarray(0, 4).toString("hex") === "89504e47" ? "image/png" : buf.subarray(8, 12).toString() === "WEBP" ? "image/webp" : "";
  return mime ? { mime, bytes: buf } : null;
}
