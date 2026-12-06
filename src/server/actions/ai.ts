"use server";

import { revalidatePath } from "next/cache";
import type { Finding } from "@/lib/analyzer";
import { aiConfigured, CHECK_FIELDS, consumeAi, factCheckPlace, interpretTaste, type CheckField, type FactCheckResult, type FactProposal } from "../ai";
import { getCurrentUser, requireAdmin } from "../auth";
import { q } from "../db";
import { getPlaceById, listSubcategories } from "../places";
import { normalizeName, PROVIDER_INFO, providerConfigured, searchProvider, type ProviderKey } from "../providers";
import { validatePlace, ValidationError } from "../validate";

const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10); // KST

// ── 맞춤형 코치: AI 취향 해석 (로그인 사용자, 하루 30회)
export type TasteAiResult = { ok: true; findings: Finding[]; unmatched: string[]; dropped: number } | { ok: false; error: string };

export async function interpretTasteAction(text: string): Promise<TasteAiResult> {
  if (!aiConfigured()) return { ok: false, error: "AI 해석이 설정되지 않았습니다." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "AI 해석은 로그인 후 사용할 수 있습니다." };
  const t = typeof text === "string" ? text.trim().slice(0, 1000) : "";
  if (t.length < 2) return { ok: false, error: "내용을 입력해 주세요." };
  if (!(await consumeAi(u.id, "taste", 30))) return { ok: false, error: "오늘의 AI 해석 횟수(30회)를 모두 사용했습니다. 규칙 기반 분석으로 진행합니다." };
  try {
    return { ok: true, ...(await interpretTaste(t)) };
  } catch (e) {
    console.error("interpretTaste", e);
    return { ok: false, error: "AI 해석에 실패했습니다. 규칙 기반 분석으로 진행합니다." };
  }
}

// ── 관리자: 장소 최신 정보 확인 (웹 검색, 하루 40회)
export type FactCheckAction = { ok: true; result: FactCheckResult } | { ok: false; error: string };

export async function factCheckAction(placeId: string): Promise<FactCheckAction> {
  const admin = await requireAdmin();
  if (!aiConfigured()) return { ok: false, error: "ANTHROPIC_API_KEY 설정이 필요합니다." };
  const place = await getPlaceById(placeId);
  if (!place) return { ok: false, error: "장소를 찾을 수 없습니다." };
  if (place.status === "sample") return { ok: false, error: "예시 장소는 확인 대상이 아닙니다." };
  if (!(await consumeAi(admin.id, "factcheck", 40))) return { ok: false, error: "오늘의 정보 확인 횟수(40회)를 모두 사용했습니다." };
  try {
    return { ok: true, result: await factCheckPlace(place) };
  } catch (e) {
    console.error("factCheck", e);
    return { ok: false, error: e instanceof Error ? e.message : "정보 확인에 실패했습니다." };
  }
}

/** 관리자가 고른 제안만 반영 (출처 자동 추가, 상태는 바꾸지 않음) */
export async function applyFactCheck(placeId: string, picked: FactProposal[]): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const place = await getPlaceById(placeId);
  if (!place) return { ok: false, message: "장소를 찾을 수 없습니다." };
  const next: Record<string, unknown> = { ...place };
  const sources = [...place.sources];
  for (const p of (Array.isArray(picked) ? picked : []).slice(0, 20)) {
    const field = p.field as CheckField;
    if (!CHECK_FIELDS.includes(field) || typeof p.value !== "string" || !p.value.trim()) continue;
    const v = p.value.trim();
    if (field === "address" || field === "phone" || field === "website") next[field] = v;
    else next[field] = { ko: v, en: v };
    const label = `웹 확인: ${String(p.sourceTitle || p.sourceUrl).slice(0, 120)} (${today()} 조회)`;
    if (!sources.some((s) => s.url === p.sourceUrl)) sources.push({ label, url: p.sourceUrl });
  }
  next.sources = sources;
  return saveMerged(place.id, next);
}

async function saveMerged(id: string, next: Record<string, unknown>): Promise<{ ok: boolean; message: string }> {
  try {
    const subs = new Set((await listSubcategories()).map((s) => `${s.category}:${s.key}`));
    const p = validatePlace(next, subs);
    p.id = id;
    await q(`update places set data=$2::jsonb, updated_at=now() where id=$1`, [id, JSON.stringify(p)]);
    revalidatePath("/", "layout");
    return { ok: true, message: "반영했습니다." };
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "저장 중 오류가 발생했습니다." };
  }
}

// ── 관리자: 좌표 찾기 (카카오·TourAPI 검색 결과에서 관리자가 선택)
export type CoordCandidate = { source: ProviderKey; sourceLabel: string; name: string; address: string; lat: number; lng: number; url: string; nameMatch: boolean };

export async function findCoords(placeId: string): Promise<{ ok: true; candidates: CoordCandidate[]; notes: string[] } | { ok: false; error: string }> {
  await requireAdmin();
  const place = await getPlaceById(placeId);
  if (!place) return { ok: false, error: "장소를 찾을 수 없습니다." };
  if (place.status === "sample") return { ok: false, error: "예시 장소에는 좌표를 넣지 않습니다." };
  const providers = (["kakao", "tourapi", "naver"] as ProviderKey[]).filter(providerConfigured);
  if (providers.length === 0) return { ok: false, error: "카카오·TourAPI·네이버 검색 키가 하나도 설정되지 않았습니다." };
  const keyword = `${place.region.sigungu.replace(/[시군구]$/, "")} ${place.name.ko.replace(/^\[예시\]\s*/, "")}`;
  const notes: string[] = [];
  const candidates: CoordCandidate[] = [];
  const target = normalizeName(place.name.ko);
  for (const p of providers) {
    try {
      for (const r of await searchProvider(p, keyword)) {
        if (r.lat === null || r.lng === null) continue;
        const n = normalizeName(r.name);
        candidates.push({ source: p, sourceLabel: PROVIDER_INFO[p].label, name: r.name, address: r.address, lat: r.lat, lng: r.lng, url: r.url, nameMatch: n.includes(target) || target.includes(n) });
      }
    } catch (e) {
      notes.push(e instanceof Error ? e.message : String(e));
    }
  }
  candidates.sort((a, b) => Number(b.nameMatch) - Number(a.nameMatch));
  return { ok: true, candidates: candidates.slice(0, 15), notes };
}

export async function applyCoords(placeId: string, c: CoordCandidate): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const place = await getPlaceById(placeId);
  if (!place) return { ok: false, message: "장소를 찾을 수 없습니다." };
  const lat = Number(c?.lat), lng = Number(c?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { ok: false, message: "좌표가 올바르지 않습니다." };
  const sources = [...place.sources];
  const label = `좌표: ${PROVIDER_INFO[c.source]?.label ?? "외부 검색"} ‘${String(c.name).slice(0, 60)}’ (${today()} 조회)`;
  if (c.url && !sources.some((s) => s.url === c.url)) sources.push({ label, url: c.url });
  const next: Record<string, unknown> = { ...place, coords: { lat, lng }, sources };
  if (!place.address && c.address) next.address = c.address;
  return saveMerged(place.id, next);
}
