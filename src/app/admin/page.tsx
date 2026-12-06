import Link from "next/link";
import { q } from "@/server/db";

export const metadata = { title: "대시보드" };

export default async function AdminHome() {
  const [[c], byStatus] = await Promise.all([
    q<{ places: number; photos: number; users: number; picks: number; taste: number; subs: number }>(`
      select (select count(*)::int from places) as places, (select count(*)::int from place_photos) as photos,
             (select count(*)::int from users) as users, (select count(*)::int from picks) as picks,
             (select count(*)::int from taste_entries) as taste, (select count(*)::int from subcategories) as subs`),
    q<{ status: string; n: number }>(`select status, count(*)::int as n from places group by status`),
  ]);
  const st = Object.fromEntries(byStatus.map((r) => [r.status, r.n]));
  const cards = [
    ["장소", c.places, `검증됨 ${st.verified ?? 0} · 미검증 ${st.unverified ?? 0} · 예시 ${st.sample ?? 0}`, "/admin/places"],
    ["사진", c.photos, "사용 권한 정보와 함께 저장", "/admin/places"],
    ["세부 카테고리", c.subs, "메인 5개 분야별", "/admin/categories"],
    ["사용자", c.users, "", "/admin/users"],
    ["MY PICK 저장", c.picks, "전체 사용자 합계", null],
    ["맞춤 취향 기록", c.taste, "전체 사용자 합계 (내용은 본인만 열람)", null],
  ] as const;
  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl text-forest-900">관리자 대시보드</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, n, note, href]) => {
          const body = (
            <>
              <div className="text-sm text-ink-600">{label}</div>
              <div className="font-serif text-4xl text-forest-900">{n}</div>
              {note && <div className="mt-1 text-xs text-ink-400">{note}</div>}
            </>
          );
          return href ? (
            <Link key={label} href={href} className="rounded-2xl bg-white p-5 ring-1 ring-ivory-200 hover:ring-gold-500">{body}</Link>
          ) : (
            <div key={label} className="rounded-2xl bg-white p-5 ring-1 ring-ivory-200">{body}</div>
          );
        })}
      </div>
      {st.sample > 0 && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          예시 데이터 {st.sample}곳이 남아 있습니다. 실제 장소로 교체하거나 삭제해 주세요 — 장소 관리에서 ‘예시’ 필터로 찾을 수 있습니다.
        </p>
      )}
      <section className="rounded-2xl bg-ivory-50 p-5 text-sm text-ink-600 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">이후 단계에서 추가될 관리 기능</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>AI 웹 검색 결과 검토·승인 큐, 폐업·영업시간 자동 확인 (3차)</li>
          <li>추천 기준(기본 가중치) 관리 (3차)</li>
          <li>저장된 여행 코스 관리 (4차) · 공유 링크 관리 (5차)</li>
        </ul>
      </section>
    </div>
  );
}
