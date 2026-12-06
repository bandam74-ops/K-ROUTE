import "server-only";
import { CATEGORIES } from "@/lib/categories";
import { DEFAULT_PROFILE } from "@/lib/profile";
import type { CategoryKey, DataStatus, Place, Source, Text } from "@/lib/types";

export class ValidationError extends Error {}

const CAT_KEYS = CATEGORIES.map((c) => c.key) as string[];
const STATUSES: DataStatus[] = ["sample", "unverified", "verified"];

const str = (v: unknown, max = 2000): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const optStr = (v: unknown, max = 2000) => str(v, max) || undefined;

function text(v: unknown, field: string, required = false): Text | undefined {
  const o = (v ?? {}) as Record<string, unknown>;
  const ko = str(o.ko), en = str(o.en);
  if (!ko && !en) {
    if (required) throw new ValidationError(`${field}: 한국어 내용을 입력해 주세요`);
    return undefined;
  }
  if (required && !ko) throw new ValidationError(`${field}: 한국어 내용은 필수입니다`);
  return { ko, en: en || ko };
}

function url(v: unknown): string | undefined {
  const s = str(v, 500);
  if (!s) return undefined;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw 0;
    return u.toString();
  } catch {
    throw new ValidationError(`올바른 주소(URL)가 아닙니다: ${s}`);
  }
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

/**
 * 장소 입력 검증 (관리자 폼·백업 복구 공통).
 * 검증됨(verified) 상태는 출처 1개 이상 + 최종 확인 날짜가 있어야 저장할 수 있다.
 */
export function validatePlace(input: unknown, validSubs: Set<string>): Place {
  const o = (input ?? {}) as Record<string, unknown>;
  const category = str(o.category) as CategoryKey;
  if (!CAT_KEYS.includes(category)) throw new ValidationError("카테고리를 선택해 주세요");
  const status = str(o.status) as DataStatus;
  if (!STATUSES.includes(status)) throw new ValidationError("데이터 상태를 선택해 주세요");

  const name = text(o.name, "장소명", true)!;
  let id = str(o.id, 80);
  if (id && !/^[a-z0-9][a-z0-9-]{1,79}$/.test(id)) throw new ValidationError("ID는 영문 소문자·숫자·하이픈만 사용할 수 있습니다");
  if (!id) id = slugify(name.en !== name.ko ? name.en : "") || `place-${Date.now().toString(36)}`;
  if (status === "sample" && !id.startsWith("sample-")) id = `sample-${id}`.slice(0, 80);

  const region = (o.region ?? {}) as Record<string, unknown>;
  const sido = str(region.sido, 20), sigungu = str(region.sigungu, 40);
  if (!sido || !sigungu) throw new ValidationError("시·도와 시·군·구를 입력해 주세요");

  const subcategories = (Array.isArray(o.subcategories) ? o.subcategories : []).map((s) => str(s, 60)).filter((s) => validSubs.has(`${category}:${s}`));

  const criteria = DEFAULT_PROFILE[category].criteria.map((c) => c.key);
  const rawAttr = (o.attributes ?? {}) as Record<string, unknown>;
  const attributes: Record<string, number | null> = {};
  for (const k of criteria) {
    const v = rawAttr[k];
    if (v === null || v === undefined || v === "") attributes[k] = null;
    else {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new ValidationError(`속성값 ${k}는 0~100 사이여야 합니다`);
      attributes[k] = Math.round(n);
    }
  }

  const sources: Source[] = (Array.isArray(o.sources) ? o.sources : [])
    .map((s) => ({ label: str((s as Source)?.label, 200), url: url((s as Source)?.url) }))
    .filter((s) => s.label)
    .slice(0, 20);

  const verifiedAt = str(o.verifiedAt, 10) || null;
  if (verifiedAt && !/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt)) throw new ValidationError("확인 날짜 형식은 YYYY-MM-DD 입니다");
  if (status === "verified" && (sources.length === 0 || !verifiedAt)) {
    throw new ValidationError("‘검증됨’ 상태는 정보 출처 1개 이상과 최종 확인 날짜가 필요합니다");
  }

  const tags = (Array.isArray(o.tags) ? o.tags : []).map((t) => text(t, "태그")).filter((t): t is Text => Boolean(t)).slice(0, 20);
  const coordsIn = o.coords as { lat?: unknown; lng?: unknown } | undefined;
  const lat = Number(coordsIn?.lat), lng = Number(coordsIn?.lng);
  const coords = coordsIn && Number.isFinite(lat) && Number.isFinite(lng) && lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132 ? { lat, lng } : undefined;

  return {
    id,
    status,
    category,
    subcategories,
    name,
    region: { sido, sigungu },
    address: optStr(o.address, 300),
    coords,
    summary: text(o.summary, "요약", true)!,
    reason: text(o.reason, "추천 이유") ?? { ko: "", en: "" },
    menu: text(o.menu, "대표 메뉴"),
    price: text(o.price, "가격"),
    hours: text(o.hours, "영업시간"),
    closed: text(o.closed, "휴무일"),
    phone: status === "sample" ? undefined : optStr(o.phone, 40),
    parking: text(o.parking, "주차"),
    reservation: text(o.reservation, "예약"),
    website: status === "sample" ? undefined : url(o.website),
    attributes,
    visitorRating: null, // 외부 출처 연동(3차) 전까지 수동 입력 받지 않음
    tags,
    sources,
    verifiedAt,
  };
}
