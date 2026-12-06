"use server";

import type { TasteEntry } from "@/lib/taste";
import { getCurrentUser } from "../auth";
import { q } from "../db";
import { listTasteEntries } from "../taste";

/** 클라이언트가 보낸 취향 기록 검증 (형식·크기 제한) */
function clean(e: TasteEntry): TasteEntry | null {
  if (!e || typeof e.id !== "string" || !/^[a-z0-9]{4,40}$/i.test(e.id)) return null;
  if (typeof e.text !== "string" || !Array.isArray(e.findings) || e.findings.length === 0 || e.findings.length > 60) return null;
  const at = new Date(e.at);
  if (Number.isNaN(at.getTime())) return null;
  const findings = JSON.stringify(e.findings);
  if (findings.length > 30_000) return null;
  return { id: e.id, at: at.toISOString(), text: e.text.slice(0, 2000), findings: JSON.parse(findings) };
}

/** 기록 추가 (여러 건 — 로그인 전 브라우저 기록 가져오기에도 사용). 반환: 계정의 전체 기록 */
export async function saveTasteEntries(entries: TasteEntry[]): Promise<TasteEntry[] | null> {
  const u = await getCurrentUser();
  if (!u) return null;
  const valid = (Array.isArray(entries) ? entries : []).slice(0, 200).map(clean).filter((e): e is TasteEntry => Boolean(e));
  const count = await q<{ c: number }>(`select count(*)::int as c from taste_entries where user_id = $1`, [u.id]);
  if (count[0].c + valid.length > 1000) throw new Error("too many entries");
  for (const e of valid) {
    await q(
      `insert into taste_entries(user_id, id, at, text, findings) values ($1,$2,$3,$4,$5::jsonb) on conflict do nothing`,
      [u.id, e.id, e.at, e.text, JSON.stringify(e.findings)],
    );
  }
  return listTasteEntries(u.id);
}

export async function deleteTasteEntry(id: string): Promise<void> {
  const u = await getCurrentUser();
  if (u) await q(`delete from taste_entries where user_id = $1 and id = $2`, [u.id, String(id)]);
}

export async function resetTasteEntries(): Promise<void> {
  const u = await getCurrentUser();
  if (u) await q(`delete from taste_entries where user_id = $1`, [u.id]);
}
