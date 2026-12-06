"use server";

import { DEFAULT_PROFILE } from "@/lib/profile";
import type { Review } from "@/lib/review";
import { getCurrentUser } from "../auth";
import { q } from "../db";
import { getPlaceById } from "../places";
import { listMyReviews } from "../reviews";

export type ReviewResult = { ok: true; reviews: Review[] } | { ok: false; error: string };

/** 방문 후기 저장 (본인 계정). 저장 시 '방문 완료' 폴더에, 다시 가고 싶음이면 '다시 방문' 폴더에도 담는다. */
export async function saveReview(input: Review): Promise<ReviewResult> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "로그인이 필요합니다." };
  const place = await getPlaceById(String(input?.placeId ?? ""));
  if (!place) return { ok: false, error: "장소를 찾을 수 없습니다." };
  if (place.status === "sample") return { ok: false, error: "예시 장소에는 후기를 남길 수 없습니다." };
  const rating = Math.round(Number(input.rating));
  if (!(rating >= 1 && rating <= 5)) return { ok: false, error: "별점을 선택해 주세요." };

  const keys = DEFAULT_PROFILE[place.category].criteria.map((c) => c.key);
  const scores: Record<string, number> = {};
  for (const k of keys) {
    const v = Math.round(Number(input.criteria?.[k]));
    if (v >= 1 && v <= 5) scores[k] = v;
  }
  const important = (Array.isArray(input.important) ? input.important : []).filter((k) => keys.includes(k));
  const visitedOn = typeof input.visitedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.visitedOn) ? input.visitedOn : null;
  const note = typeof input.note === "string" ? input.note.slice(0, 2000) : "";

  await q(
    `insert into reviews(user_id, place_id, rating, criteria, note, revisit, visited_on)
     values ($1,$2,$3,$4::jsonb,$5,$6,$7)
     on conflict (user_id, place_id) do update set rating=excluded.rating, criteria=excluded.criteria, note=excluded.note,
       revisit=excluded.revisit, visited_on=excluded.visited_on, updated_at=now()`,
    [u.id, place.id, rating, JSON.stringify({ scores, important }), note, Boolean(input.revisit), visitedOn],
  );
  const kinds = input.revisit ? ["visited", "revisit"] : ["visited"];
  await q(
    `insert into picks(folder_id, place_id) select id, $2 from pick_folders where user_id = $1 and kind = any($3::text[]) on conflict do nothing`,
    [u.id, place.id, kinds],
  );
  return { ok: true, reviews: await listMyReviews(u.id) };
}

export async function deleteReview(placeId: string): Promise<ReviewResult> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "로그인이 필요합니다." };
  await q(`delete from reviews where user_id = $1 and place_id = $2`, [u.id, String(placeId)]);
  return { ok: true, reviews: await listMyReviews(u.id) };
}
