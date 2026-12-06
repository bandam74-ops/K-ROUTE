import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/auth";

export const metadata: Metadata = { title: { default: "관리자", template: "%s · 관리자 · K-ROUTE" }, robots: { index: false } };

const NAV = [
  ["/admin", "대시보드"],
  ["/admin/places", "장소 관리"],
  ["/admin/discover", "장소 발굴"],
  ["/admin/categories", "세부 카테고리"],
  ["/admin/users", "사용자"],
  ["/admin/backup", "백업 · 복구"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center gap-3 border-b border-ivory-300 pb-4">
        <span className="rounded-full bg-gold-500 px-3 py-1 text-xs font-bold text-forest-950">ADMIN</span>
        <nav className="flex flex-wrap gap-1 text-sm">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-1.5 hover:bg-ivory-200">{label}</Link>
          ))}
        </nav>
        <span className="ml-auto text-xs text-ink-400">{admin.name} · {admin.email}</span>
      </div>
      {children}
    </div>
  );
}
