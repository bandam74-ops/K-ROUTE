import "server-only";
import type { CategoryKey, PhotoMeta, Place, SubcategoryRow } from "@/lib/types";
import { q } from "./db";

type PlaceRow = { id: string; status: Place["status"]; category: CategoryKey; sido: string; sigungu: string; subcategories: string[]; data: Place; verified_at: string | null };

const SELECT = `select id, status, category, sido, sigungu, subcategories, data, verified_at::text as verified_at from places`;

async function attachPhotos(places: Place[]): Promise<Place[]> {
  if (places.length === 0) return places;
  const rows = await q<{ id: string; place_id: string; license: string; credit: string; source_url: string }>(
    `select id::text, place_id, license, credit, source_url from place_photos where place_id = any($1::text[]) order by sort, created_at`,
    [places.map((p) => p.id)],
  );
  const by = new Map<string, PhotoMeta[]>();
  for (const r of rows) {
    const list = by.get(r.place_id) ?? [];
    list.push({ id: r.id, license: r.license, credit: r.credit, sourceUrl: r.source_url });
    by.set(r.place_id, list);
  }
  return places.map((p) => ({ ...p, photos: by.get(p.id) ?? [] }));
}

/** DB 행 → Place (인덱스 컬럼이 JSON보다 우선) */
function toPlace(r: PlaceRow): Place {
  return {
    ...r.data,
    id: r.id,
    status: r.status,
    category: r.category,
    region: { sido: r.sido, sigungu: r.sigungu },
    subcategories: r.subcategories,
    verifiedAt: r.verified_at,
  };
}

export async function listPlaces(opts: { category?: CategoryKey } = {}): Promise<Place[]> {
  const rows = opts.category
    ? await q<PlaceRow>(`${SELECT} where category = $1 order by created_at, id`, [opts.category])
    : await q<PlaceRow>(`${SELECT} order by created_at, id`);
  return attachPhotos(rows.map(toPlace));
}

export async function getPlaceById(id: string): Promise<Place | null> {
  const rows = await q<PlaceRow>(`${SELECT} where id = $1`, [id]);
  if (!rows[0]) return null;
  return (await attachPhotos([toPlace(rows[0])]))[0];
}

export async function listSubcategories(): Promise<SubcategoryRow[]> {
  const rows = await q<{ category: CategoryKey; key: string; label_ko: string; label_en: string; sort: number }>(
    `select category, key, label_ko, label_en, sort from subcategories order by category, sort, key`,
  );
  return rows.map((r) => ({ category: r.category, key: r.key, label: { ko: r.label_ko, en: r.label_en }, sort: r.sort }));
}

export async function getPhoto(id: string): Promise<{ mime: string; bytes: Uint8Array } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await q<{ mime: string; bytes: Uint8Array }>(`select mime, bytes from place_photos where id = $1`, [id]);
  return rows[0] ?? null;
}
