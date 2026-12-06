import "server-only";
import { q, db } from "./db";
import { listPlaces, listSubcategories } from "./places";
import { ValidationError, validatePlace } from "./validate";

/**
 * 콘텐츠 백업: 장소 · 세부 카테고리 · 사진(base64).
 * 사용자 계정·개인 취향·MY PICK은 개인정보이므로 이 파일에 포함하지 않는다
 * (운영 DB 제공사(Neon·Supabase)의 자동 백업/시점 복구 기능으로 보호).
 */
export type Backup = {
  app: "k-route";
  version: 1;
  exportedAt: string;
  subcategories: { category: string; key: string; label: { ko: string; en: string }; sort: number }[];
  places: unknown[];
  photos: { id: string; placeId: string; mime: string; base64: string; license: string; credit: string; sourceUrl: string; sort: number }[];
};

export async function exportBackup(): Promise<Backup> {
  const [subcategories, places, photos] = await Promise.all([
    listSubcategories(),
    listPlaces(),
    q<{ id: string; place_id: string; mime: string; bytes: Uint8Array; license: string; credit: string; source_url: string; sort: number }>(
      `select id::text, place_id, mime, bytes, license, credit, source_url, sort from place_photos order by place_id, sort`,
    ),
  ]);
  return {
    app: "k-route",
    version: 1,
    exportedAt: new Date().toISOString(),
    subcategories,
    places: places.map(({ photos: _p, ...rest }) => rest),
    photos: photos.map((p) => ({
      id: p.id,
      placeId: p.place_id,
      mime: p.mime,
      base64: Buffer.from(p.bytes).toString("base64"),
      license: p.license,
      credit: p.credit,
      sourceUrl: p.source_url,
      sort: p.sort,
    })),
  };
}

const MIMES = ["image/jpeg", "image/png", "image/webp"];

/** 복구: 백업 파일 내용으로 콘텐츠를 교체 (전체 검증 후 단일 트랜잭션) */
export async function importBackup(raw: unknown, userId: string): Promise<{ places: number; photos: number; subcategories: number }> {
  const b = raw as Backup;
  if (!b || b.app !== "k-route" || b.version !== 1 || !Array.isArray(b.places) || !Array.isArray(b.subcategories)) {
    throw new ValidationError("K-ROUTE 백업 파일이 아닙니다");
  }
  const subs = b.subcategories.map((s) => {
    if (!s?.category || !/^[a-z0-9-]{1,60}$/.test(s.key ?? "") || !s.label?.ko) throw new ValidationError(`세부 카테고리 형식 오류: ${s?.key}`);
    return { category: String(s.category), key: s.key, ko: String(s.label.ko).slice(0, 60), en: String(s.label.en || s.label.ko).slice(0, 60), sort: Number(s.sort) || 0 };
  });
  const valid = new Set(subs.map((s) => `${s.category}:${s.key}`));
  const places = b.places.map((p) => validatePlace(p, valid));
  const ids = new Set(places.map((p) => p.id));
  const photos = (b.photos ?? []).map((ph) => {
    if (!ids.has(ph.placeId) || !MIMES.includes(ph.mime) || !ph.license) throw new ValidationError("사진 데이터 형식 오류");
    return { ...ph, bytes: Buffer.from(ph.base64, "base64") };
  });

  const d = await db();
  await d.tx(async (tq) => {
    await tq(`delete from subcategories`);
    for (const s of subs) await tq(`insert into subcategories(category, key, label_ko, label_en, sort) values ($1,$2,$3,$4,$5)`, [s.category, s.key, s.ko, s.en, s.sort]);
    // 백업에 없는 장소만 삭제 (남는 장소의 MY PICK 저장 기록은 유지)
    await tq(`delete from places where not (id = any($1::text[]))`, [[...ids]]);
    for (const p of places) {
      await tq(
        `insert into places(id, status, category, sido, sigungu, subcategories, data, verified_at, created_by)
         values ($1,$2,$3,$4,$5,$6::text[],$7::jsonb,$8,$9)
         on conflict (id) do update set status = excluded.status, category = excluded.category, sido = excluded.sido,
           sigungu = excluded.sigungu, subcategories = excluded.subcategories, data = excluded.data,
           verified_at = excluded.verified_at, updated_at = now()`,
        [p.id, p.status, p.category, p.region.sido, p.region.sigungu, p.subcategories, JSON.stringify(p), p.verifiedAt, userId],
      );
    }
    await tq(`delete from place_photos`);
    for (const ph of photos) {
      await tq(
        `insert into place_photos(place_id, mime, bytes, license, credit, source_url, sort) values ($1,$2,$3,$4,$5,$6,$7)`,
        [ph.placeId, ph.mime, ph.bytes, ph.license, ph.credit ?? "", ph.sourceUrl ?? "", ph.sort ?? 0],
      );
    }
  });
  return { places: places.length, photos: photos.length, subcategories: subs.length };
}
