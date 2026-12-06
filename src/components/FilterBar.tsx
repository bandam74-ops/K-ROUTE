"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { Category } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";
import { REGIONS } from "@/lib/regions";

export type FilterValues = { q?: string; sido?: string; sigungu?: string; sub?: string; sort?: string; real?: string };

/**
 * 탐색 필터: 2단계(지역) → 3단계(세부 카테고리) → 4단계(정렬).
 * 결과는 URL 쿼리에 반영되어 그대로 공유할 수 있다.
 */
export default function FilterBar({ category, values, withQuery = false }: { category?: Category; values: FilterValues; withQuery?: boolean }) {
  const { locale } = usePrefs();
  const ko = locale === "ko";
  const router = useRouter();
  const pathname = usePathname();
  const [v, setV] = useState<FilterValues>(values);
  const sido = REGIONS.find((r) => r.key === v.sido);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams();
    for (const [k, val] of Object.entries(v)) if (val) qs.set(k, val);
    router.push(`${pathname}${qs.size ? `?${qs}` : ""}`);
  }

  const field = "w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-sm focus:border-gold-500 outline-none disabled:bg-ivory-100";
  const label = "mb-1 block text-[11px] font-semibold tracking-wider text-ink-600";

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl bg-ivory-50 p-4 ring-1 ring-ivory-200 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
      {withQuery && (
        <div className="sm:col-span-2 lg:col-span-2">
          <label className={label} htmlFor="f-q">{ko ? "검색어" : "Keyword"}</label>
          <input id="f-q" value={v.q ?? ""} onChange={(e) => setV({ ...v, q: e.target.value })} className={field} />
        </div>
      )}
      <div>
        <label className={label} htmlFor="f-sido">{ko ? "시·도" : "Province"}</label>
        <select id="f-sido" value={v.sido ?? ""} onChange={(e) => setV({ ...v, sido: e.target.value, sigungu: "" })} className={field}>
          <option value="">{ko ? "전국" : "Nationwide"}</option>
          {REGIONS.map((r) => (
            <option key={r.key} value={r.key}>{r.label[locale]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="f-sgg">{ko ? "시·군·구" : "City / County"}</label>
        <select id="f-sgg" value={v.sigungu ?? ""} onChange={(e) => setV({ ...v, sigungu: e.target.value })} className={field} disabled={!sido || sido.sigungu.length === 0}>
          <option value="">{!sido ? (ko ? "시·도를 먼저 선택" : "Pick province first") : sido.sigungu.length === 0 ? (ko ? "데이터 준비 중" : "Coming soon") : ko ? "전체" : "All"}</option>
          {sido?.sigungu.map((g) => (
            <option key={g.key} value={g.key}>{g.label[locale]}</option>
          ))}
        </select>
      </div>
      {category && (
        <div>
          <label className={label} htmlFor="f-sub">{ko ? "세부 카테고리" : "Type"}</label>
          <select id="f-sub" value={v.sub ?? ""} onChange={(e) => setV({ ...v, sub: e.target.value })} className={field}>
            <option value="">{ko ? "전체" : "All"}</option>
            {category.subcategories.map((s) => (
              <option key={s.key} value={s.key}>{s.label[locale]}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={label} htmlFor="f-sort">{ko ? "정렬" : "Sort"}</label>
        <select id="f-sort" value={v.sort ?? "match"} onChange={(e) => setV({ ...v, sort: e.target.value })} className={field}>
          <option value="match">{ko ? "맞춤 적합도순" : "Best match"}</option>
          <option value="status">{ko ? "정보 신뢰도순" : "Data reliability"}</option>
          <option value="name">{ko ? "이름순" : "Name"}</option>
          <option value="near">{ko ? "내 위치에서 가까운 순" : "Nearest to me"}</option>
        </select>
      </div>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-1">
        <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-600">
          <input type="checkbox" checked={v.real === "1"} onChange={(e) => setV({ ...v, real: e.target.checked ? "1" : "" })} className="accent-forest-700" />
          {ko ? "예시 제외" : "Hide samples"}
        </label>
        <button className="ml-auto rounded-lg bg-forest-800 px-4 py-2 text-sm font-medium text-ivory-50 hover:bg-forest-700">{ko ? "적용" : "Apply"}</button>
      </div>
    </form>
  );
}
