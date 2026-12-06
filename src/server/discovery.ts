import "server-only";
import type { CategoryKey, Place } from "@/lib/types";
import { q } from "./db";
import { listPlaces } from "./places";
import { distanceMeters, normalizeName, type ProviderKey } from "./providers";

export type Candidate = {
  id: string;
  source: ProviderKey;
  externalId: string;
  query: string;
  category: CategoryKey | null;
  name: string;
  address: string;
  sido: string;
  sigungu: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  url: string;
  sourceCategory: string;
  imageUrl: string;
  imageLicense: string;
  status: "new" | "approved" | "rejected" | "merged";
  placeId: string | null;
  fetchedAt: string;
};

export type Duplicate = { kind: "place" | "candidate"; id: string; name: string; reason: string };

type Row = {
  id: string; source: ProviderKey; external_id: string; query: string; category: CategoryKey | null; name: string; address: string; sido: string; sigungu: string;
  lat: number | null; lng: number | null; phone: string; url: string; source_category: string; image_url: string; image_license: string;
  status: Candidate["status"]; place_id: string | null; fetched_at: string;
};

const toCandidate = (r: Row): Candidate => ({
  id: r.id, source: r.source, externalId: r.external_id, query: r.query, category: r.category, name: r.name, address: r.address, sido: r.sido, sigungu: r.sigungu,
  lat: r.lat, lng: r.lng, phone: r.phone, url: r.url, sourceCategory: r.source_category, imageUrl: r.image_url, imageLicense: r.image_license,
  status: r.status, placeId: r.place_id, fetchedAt: new Date(r.fetched_at).toISOString(),
});

const SELECT = `select id::text, source, external_id, query, category, name, address, sido, sigungu, lat, lng, phone, url, source_category, image_url, image_license, status, place_id, fetched_at::text as fetched_at from discovery_candidates`;

export async function getCandidate(id: string): Promise<Candidate | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await q<Row>(`${SELECT} where id = $1`, [id]);
  return r[0] ? toCandidate(r[0]) : null;
}

const digits = (s: string) => s.replace(/\D/g, "");

/** 같은 장소일 가능성 판단: 이름(정규화) + 거리 150m 이내 / 전화번호 / 이름 + 같은 시·군 */
export function findDuplicates(c: Candidate, places: Place[], others: Candidate[]): Duplicate[] {
  const out: Duplicate[] = [];
  const n = normalizeName(c.name);
  const phone = digits(c.phone);
  const near = (lat?: number | null, lng?: number | null) =>
    c.lat !== null && c.lng !== null && typeof lat === "number" && typeof lng === "number" ? distanceMeters({ lat: c.lat, lng: c.lng }, { lat, lng }) : null;
  const sameName = (x: string) => {
    const m = normalizeName(x);
    return m.length >= 2 && n.length >= 2 && (m === n || m.includes(n) || n.includes(m));
  };

  for (const p of places) {
    if (p.status === "sample") continue;
    const d = near(p.coords?.lat, p.coords?.lng);
    const reasons: string[] = [];
    if (sameName(p.name.ko) && d !== null && d < 150) reasons.push(`이름 유사 · ${Math.round(d)}m`);
    else if (sameName(p.name.ko) && p.region.sigungu === c.sigungu) reasons.push("이름 유사 · 같은 시·군");
    if (phone.length >= 8 && digits(p.phone ?? "") === phone) reasons.push("전화번호 같음");
    if (p.sources.some((s) => s.url && s.url === c.url)) reasons.push("같은 출처 주소");
    if (reasons.length) out.push({ kind: "place", id: p.id, name: p.name.ko, reason: reasons.join(", ") });
  }
  for (const o of others) {
    if (o.id === c.id || o.source === c.source || o.status === "rejected") continue;
    const d = near(o.lat, o.lng);
    if (sameName(o.name) && ((d !== null && d < 150) || (d === null && o.sigungu === c.sigungu))) {
      out.push({ kind: "candidate", id: o.id, name: `${o.name} (${o.source})`, reason: d !== null ? `다른 출처 · ${Math.round(d)}m` : "다른 출처 · 같은 시·군" });
    }
  }
  return out;
}

export async function listCandidates(status: Candidate["status"] | "all" = "new"): Promise<(Candidate & { dupes: Duplicate[] })[]> {
  const rows = status === "all"
    ? await q<Row>(`${SELECT} order by fetched_at desc limit 300`)
    : await q<Row>(`${SELECT} where status = $1 order by fetched_at desc limit 300`, [status]);
  const list = rows.map(toCandidate);
  const all = status === "new" ? list : (await q<Row>(`${SELECT} where status = 'new' limit 500`)).map(toCandidate);
  const places = await listPlaces();
  return list.map((c) => ({ ...c, dupes: c.status === "new" ? findDuplicates(c, places, all) : [] }));
}
