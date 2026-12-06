"use server";

import { revalidatePath } from "next/cache";
import { CATEGORIES } from "@/lib/categories";
import { DEFAULT_PROFILE } from "@/lib/profile";
import { REGIONS } from "@/lib/regions";
import type { CategoryKey, Place } from "@/lib/types";
import { requireAdmin } from "../auth";
import { q } from "../db";
import { getCandidate } from "../discovery";
import { getPlaceById, listSubcategories } from "../places";
import { fetchLicensedImage, PROVIDER_INFO, providerConfigured, searchProvider, type ProviderKey } from "../providers";
import { slugify, validatePlace, ValidationError } from "../validate";

type Result = { ok: true; message: string; id?: string } | { ok: false; error: string };
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const PROVIDERS: ProviderKey[] = ["tourapi", "kakao", "naver"];

/** 외부 검색 → 발굴 후보 저장 (이미 있는 후보는 정보만 갱신하고 승인·거절 상태는 유지) */
export async function runDiscovery(keyword: string, providers: ProviderKey[]): Promise<{ ok: boolean; saved: number; found: number; errors: string[] }> {
  await requireAdmin();
  const kw = String(keyword ?? "").trim().slice(0, 60);
  if (kw.length < 2) return { ok: false, saved: 0, found: 0, errors: ["검색어를 2글자 이상 입력해 주세요."] };
  const errors: string[] = [];
  let saved = 0, found = 0;
  for (const p of (Array.isArray(providers) ? providers : []).filter((x) => PROVIDERS.includes(x))) {
    if (!providerConfigured(p)) {
      errors.push(`${PROVIDER_INFO[p].label}: 설정 필요 (${PROVIDER_INFO[p].env})`);
      continue;
    }
    try {
      const results = await searchProvider(p, kw);
      found += results.length;
      for (const r of results) {
        const rows = await q(
          `insert into discovery_candidates(source, external_id, query, category, name, address, sido, sigungu, lat, lng, phone, url, source_category, image_url, image_license)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
           on conflict (source, external_id) do update set query=excluded.query, name=excluded.name, address=excluded.address, sido=excluded.sido,
             sigungu=excluded.sigungu, lat=excluded.lat, lng=excluded.lng, phone=excluded.phone, url=excluded.url, source_category=excluded.source_category,
             image_url=excluded.image_url, image_license=excluded.image_license, fetched_at=now()
           returning (xmax = 0) as inserted`,
          [r.source, r.externalId, kw, r.category, r.name, r.address, r.sido, r.sigungu, r.lat, r.lng, r.phone, r.url, r.sourceCategory, r.imageUrl, r.imageLicense],
        );
        if ((rows[0] as { inserted?: boolean })?.inserted) saved++;
      }
    } catch (e) {
      errors.push(`${PROVIDER_INFO[p].label}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  revalidatePath("/admin/discover");
  return { ok: errors.length === 0 || found > 0, saved, found, errors };
}

/**
 * 후보 승인 → '미확인(unverified)' 장소로 등록. 외부 검색 결과에 있던 사실(이름·주소·좌표·전화·출처)만 넣고
 * 소개 문구와 취향 속성값은 비워 둔다 (관리자가 확인 후 작성).
 */
export async function approveCandidate(id: string, opts: { category: CategoryKey; sido?: string; sigungu?: string; importImage?: boolean }): Promise<Result> {
  const admin = await requireAdmin();
  const c = await getCandidate(id);
  if (!c) return { ok: false, error: "후보를 찾을 수 없습니다." };
  if (c.status !== "new") return { ok: false, error: "이미 처리된 후보입니다." };
  const category = opts?.category;
  if (!CATEGORIES.some((x) => x.key === category)) return { ok: false, error: "카테고리를 선택해 주세요." };
  const sido = String(opts.sido || c.sido).trim(), sigungu = String(opts.sigungu || c.sigungu).trim();
  if (!REGIONS.some((r) => r.key === sido) || !sigungu) return { ok: false, error: "시·도와 시·군·구를 확인해 주세요." };

  const label = PROVIDER_INFO[c.source].label;
  let pid = `${c.source}-${slugify(c.externalId) || Date.now().toString(36)}`.slice(0, 80);
  if (c.source === "naver") pid = `naver-${Date.now().toString(36)}`;
  if ((await q(`select 1 from places where id = $1`, [pid])).length) return { ok: false, error: `ID ‘${pid}’ 장소가 이미 있습니다. ‘기존 장소에 합치기’를 사용해 주세요.` };

  const draft: Partial<Place> & Record<string, unknown> = {
    id: pid,
    status: "unverified",
    category,
    subcategories: [],
    name: { ko: c.name, en: c.name },
    region: { sido, sigungu },
    address: c.address || undefined,
    coords: c.lat !== null && c.lng !== null ? { lat: c.lat, lng: c.lng } : undefined,
    summary: { ko: `${label}에서 찾은 장소입니다 (분류: ${c.sourceCategory || "정보 없음"}). 소개와 추천 이유는 확인 후 작성됩니다.`, en: `Found via ${label}. Description pending review.` },
    reason: { ko: "", en: "" },
    phone: c.phone || undefined,
    attributes: Object.fromEntries(DEFAULT_PROFILE[category].criteria.map((x) => [x.key, null])),
    tags: [],
    sources: [{ label: `${label} (${today()} 조회)`, url: c.url || undefined }],
    verifiedAt: null,
  };
  try {
    const subs = new Set((await listSubcategories()).map((s) => `${s.category}:${s.key}`));
    const p = validatePlace(draft, subs);
    p.id = pid;
    await q(
      `insert into places(id, status, category, sido, sigungu, subcategories, data, verified_at, created_by) values ($1,$2,$3,$4,$5,$6::text[],$7::jsonb,null,$8)`,
      [p.id, p.status, p.category, p.region.sido, p.region.sigungu, p.subcategories, JSON.stringify(p), admin.id],
    );
    let photoMsg = "";
    if (opts.importImage && c.imageUrl && c.imageLicense) {
      const img = await fetchLicensedImage(c.imageUrl).catch(() => null);
      if (img) {
        await q(`insert into place_photos(place_id, mime, bytes, license, credit, source_url, sort) values ($1,$2,$3,$4,$5,$6,0)`, [p.id, img.mime, img.bytes, c.imageLicense, "한국관광공사", c.imageUrl]);
        photoMsg = " · 공공누리 사진 1장 등록";
      } else photoMsg = " · 사진은 가져오지 못했습니다";
    }
    await q(`update discovery_candidates set status='approved', place_id=$2 where id=$1`, [c.id, p.id]);
    revalidatePath("/", "layout");
    return { ok: true, id: p.id, message: `‘${c.name}’을(를) 미확인 장소로 등록했습니다${photoMsg}. 소개·속성값을 채워 주세요.` };
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "등록 중 오류가 발생했습니다." };
  }
}

/** 기존 장소에 합치기: 출처 추가, 비어 있는 주소·좌표·전화만 채움 */
export async function mergeCandidate(id: string, placeId: string): Promise<Result> {
  await requireAdmin();
  const c = await getCandidate(id);
  const place = await getPlaceById(placeId);
  if (!c || !place) return { ok: false, error: "후보 또는 장소를 찾을 수 없습니다." };
  if (place.status === "sample") return { ok: false, error: "예시 장소에는 합칠 수 없습니다." };
  const next: Record<string, unknown> = { ...place };
  if (!place.address && c.address) next.address = c.address;
  if (!place.coords && c.lat !== null && c.lng !== null) next.coords = { lat: c.lat, lng: c.lng };
  if (!place.phone && c.phone) next.phone = c.phone;
  const label = PROVIDER_INFO[c.source].label;
  next.sources = place.sources.some((s) => s.url && s.url === c.url) ? place.sources : [...place.sources, { label: `${label} (${today()} 조회)`, url: c.url || undefined }];
  try {
    const subs = new Set((await listSubcategories()).map((s) => `${s.category}:${s.key}`));
    const p = validatePlace(next, subs);
    p.id = place.id;
    await q(`update places set data=$2::jsonb, updated_at=now() where id=$1`, [place.id, JSON.stringify(p)]);
    await q(`update discovery_candidates set status='merged', place_id=$2 where id=$1`, [c.id, place.id]);
    revalidatePath("/", "layout");
    return { ok: true, message: `‘${place.name.ko}’에 출처를 추가했습니다.` };
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "처리 중 오류가 발생했습니다." };
  }
}

export async function rejectCandidate(id: string): Promise<Result> {
  await requireAdmin();
  await q(`update discovery_candidates set status='rejected' where id=$1 and status='new'`, [String(id)]);
  revalidatePath("/admin/discover");
  return { ok: true, message: "제외했습니다." };
}

export async function clearRejected(): Promise<Result> {
  await requireAdmin();
  await q(`delete from discovery_candidates where status='rejected'`);
  revalidatePath("/admin/discover");
  return { ok: true, message: "제외한 후보를 비웠습니다." };
}
