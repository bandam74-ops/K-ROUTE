import "server-only";
import type { TasteEntry } from "@/lib/taste";
import { q } from "./db";

/** 사용자의 취향 기록 (서버 전용 — 클라이언트에서 직접 호출 불가) */
export async function listTasteEntries(userId: string): Promise<TasteEntry[]> {
  const rows = await q<{ id: string; at: string; text: string; findings: TasteEntry["findings"] }>(
    `select id, at::text as at, text, findings from taste_entries where user_id = $1 order by at, id`,
    [userId],
  );
  return rows.map((r) => ({ ...r, at: new Date(r.at).toISOString() }));
}
