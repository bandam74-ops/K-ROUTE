import RoleButton from "@/components/admin/RoleButton";
import { requireAdmin } from "@/server/auth";
import { q } from "@/server/db";

export const metadata = { title: "사용자" };

export default async function AdminUsers() {
  const me = await requireAdmin();
  const users = await q<{ id: string; email: string | null; name: string; role: "user" | "admin"; created_at: string; providers: string[] | null; picks: number; taste: number }>(`
    select u.id::text, u.email, u.name, u.role, u.created_at::text,
           array_remove(array_agg(distinct o.provider), null) as providers,
           (select count(*)::int from picks p join pick_folders f on f.id = p.folder_id where f.user_id = u.id) as picks,
           (select count(*)::int from taste_entries t where t.user_id = u.id) as taste
      from users u left join oauth_accounts o on o.user_id = u.id
     group by u.id order by u.created_at`);
  return (
    <div className="space-y-5">
      <h1 className="font-serif text-3xl text-forest-900">사용자</h1>
      <p className="text-sm text-ink-600">개인 취향 내용과 저장 장소 목록은 본인만 볼 수 있으며, 관리자 화면에는 개수만 표시됩니다. 환경변수 ADMIN_EMAILS에 등록된 이메일은 로그인 시 자동으로 관리자가 됩니다.</p>
      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-ivory-200">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-ivory-50 text-left text-xs text-ink-600">
            <tr><th className="p-3">이름</th><th className="p-3">이메일</th><th className="p-3">로그인 방식</th><th className="p-3">저장·취향</th><th className="p-3">가입일</th><th className="p-3">권한</th></tr>
          </thead>
          <tbody className="divide-y divide-ivory-200">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-medium">{u.name}</td>
                <td className="p-3 text-xs">{u.email ?? "—"}</td>
                <td className="p-3 text-xs">{[...(u.providers ?? []), ...(u.email && !(u.providers ?? []).length ? ["이메일"] : [])].join(", ") || "이메일"}</td>
                <td className="p-3 text-xs">MY PICK {u.picks} · 취향 {u.taste}</td>
                <td className="p-3 text-xs">{u.created_at.slice(0, 10)}</td>
                <td className="p-3">{u.id === me.id ? <span className="text-xs font-semibold">관리자 (나)</span> : <RoleButton userId={u.id} role={u.role} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
