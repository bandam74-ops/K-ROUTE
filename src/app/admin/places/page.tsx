import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { listPlaces } from "@/server/places";

export const metadata = { title: "장소 관리" };

type Search = Promise<Record<string, string | undefined>>;
const STATUS: Record<string, [string, string]> = {
  sample: ["예시", "bg-amber-100 text-amber-900"],
  unverified: ["미검증", "bg-sky-50 text-sky-900"],
  verified: ["검증됨", "bg-emerald-50 text-emerald-900"],
};

export default async function AdminPlaces({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const kw = (sp.q ?? "").trim().toLowerCase();
  const all = await listPlaces();
  const list = all.filter(
    (p) =>
      (!sp.status || p.status === sp.status) &&
      (!sp.category || p.category === sp.category) &&
      (!kw || [p.id, p.name.ko, p.name.en, p.region.sigungu].join(" ").toLowerCase().includes(kw)),
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl text-forest-900">장소 관리</h1>
        <Link href="/admin/places/new" className="ml-auto rounded-full bg-forest-800 px-5 py-2 text-sm font-semibold text-ivory-50">+ 새 장소 등록</Link>
      </div>
      <form className="flex flex-wrap gap-2 text-sm">
        <input name="q" defaultValue={sp.q} placeholder="이름·ID·지역 검색" className="rounded-lg border border-ivory-300 bg-white px-3 py-2" />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-lg border border-ivory-300 bg-white px-3 py-2">
          <option value="">전체 상태</option>
          <option value="verified">검증됨</option>
          <option value="unverified">미검증</option>
          <option value="sample">예시</option>
        </select>
        <select name="category" defaultValue={sp.category ?? ""} className="rounded-lg border border-ivory-300 bg-white px-3 py-2">
          <option value="">전체 분야</option>
          {["eat", "rest", "play", "see", "stay"].map((k) => <option key={k} value={k}>{getCategory(k)!.label.ko}</option>)}
        </select>
        <button className="rounded-lg bg-ivory-200 px-4">검색</button>
        <span className="self-center text-ink-400">{list.length} / {all.length}곳</span>
      </form>
      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-ivory-200">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-ivory-50 text-left text-xs text-ink-600">
            <tr><th className="p-3">장소명</th><th className="p-3">분야</th><th className="p-3">지역</th><th className="p-3">상태</th><th className="p-3">사진</th><th className="p-3">확인일</th><th className="p-3" /></tr>
          </thead>
          <tbody className="divide-y divide-ivory-200">
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-ivory-50">
                <td className="p-3"><div className="font-medium text-forest-900">{p.name.ko}</div><div className="text-[11px] text-ink-400">{p.id}</div></td>
                <td className="p-3">{getCategory(p.category)!.label.ko}</td>
                <td className="p-3">{p.region.sido} {p.region.sigungu}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[p.status][1]}`}>{STATUS[p.status][0]}</span></td>
                <td className="p-3">{p.photos?.length ?? 0}</td>
                <td className="p-3 text-xs">{p.verifiedAt ?? "—"}</td>
                <td className="p-3 text-right whitespace-nowrap">
                  <Link href={`/place/${p.id}`} className="mr-3 text-xs text-ink-600 underline">보기</Link>
                  <Link href={`/admin/places/${p.id}`} className="text-xs font-semibold text-forest-700 underline">편집</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
