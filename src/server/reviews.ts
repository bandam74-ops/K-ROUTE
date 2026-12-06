import "server-only";
import type { Review } from "@/lib/review";
import { q } from "./db";

type Row = { place_id: string; rating: number; criteria: { scores?: Record<string, number>; important?: string[] }; note: string; revisit: boolean; visited_on: string | null; updated_at: string };

const toReview = (r: Row): Review => ({
  placeId: r.place_id,
  rating: r.rating,
  criteria: r.criteria?.scores ?? {},
  important: r.criteria?.important ?? [],
  note: r.note,
  revisit: r.revisit,
  visitedOn: r.visited_on,
  updatedAt: new Date(r.updated_at).toISOString(),
});

const SELECT = `select place_id, rating, criteria, note, revisit, visited_on::text as visited_on, updated_at::text as updated_at from reviews`;

/** 본인 후기만 조회 (서버 전용) */
export async function listMyReviews(userId: string): Promise<Review[]> {
  return (await q<Row>(`${SELECT} where user_id = $1 order by updated_at desc`, [userId])).map(toReview);
}
