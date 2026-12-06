"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORIES } from "@/lib/categories";
import type { SubcategoryRow } from "@/lib/types";
import { deleteSubcategory, saveSubcategory } from "@/server/actions/admin";

export default function CategoryManager({ subs, used }: { subs: SubcategoryRow[]; used: Record<string, number> }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const cell = "rounded-md border border-ivory-300 bg-white px-2 py-1 text-sm";

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: r.message ?? "완료" } : { ok: false, text: r.error ?? "오류" });
      if (r.ok) router.refresh();
    });

  return (
    <div className="space-y-6">
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-forest-700" : "text-red-700"}`}>{msg.text}</p>}
      {CATEGORIES.map((c) => {
        const rows = subs.filter((s) => s.category === c.key);
        return (
          <section key={c.key} className="rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
            <h2 className="mb-3 font-semibold text-forest-900">{c.icon} {c.label.ko} <span className="text-xs tracking-widest text-gold-600">{c.code}</span></h2>
            {rows.map((s) => (
              <form
                key={s.key}
                id={`sub-${c.key}-${s.key}`}
                hidden
                action={(f) => run(() => saveSubcategory({ category: c.key, key: s.key, ko: String(f.get("ko")), en: String(f.get("en")), sort: Number(f.get("sort")), isNew: false }))}
              />
            ))}
            <form
              id={`sub-${c.key}-new`}
              hidden
              action={(f) => run(() => saveSubcategory({ category: c.key, key: String(f.get("key")), ko: String(f.get("ko")), en: String(f.get("en")), sort: rows.length, isNew: true }))}
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="text-left text-xs text-ink-600">
                  <tr><th className="p-1">키</th><th className="p-1">한국어</th><th className="p-1">English</th><th className="p-1">순서</th><th className="p-1">사용</th><th /></tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                      <tr key={s.key}>
                        <td className="p-1 font-mono text-xs text-ink-600">{s.key}</td>
                        <td className="p-1"><input form={`sub-${c.key}-${s.key}`} name="ko" defaultValue={s.label.ko} className={cell} required /></td>
                        <td className="p-1"><input form={`sub-${c.key}-${s.key}`} name="en" defaultValue={s.label.en} className={cell} /></td>
                        <td className="p-1"><input form={`sub-${c.key}-${s.key}`} name="sort" type="number" defaultValue={s.sort} className={`${cell} w-16`} /></td>
                        <td className="p-1 text-xs text-ink-400">{used[`${c.key}:${s.key}`] ?? 0}곳</td>
                        <td className="whitespace-nowrap p-1 text-right">
                          <button form={`sub-${c.key}-${s.key}`} disabled={pending} className="mr-2 text-xs font-semibold text-forest-700 underline">저장</button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => confirm(`‘${s.label.ko}’를 삭제할까요?`) && run(() => deleteSubcategory(c.key, s.key))}
                            className="text-xs text-red-700 underline"
                          >
                            삭제
                          </button>
                        </td>
                      </tr>
                  ))}
                    <tr className="bg-ivory-50">
                      <td className="p-1"><input form={`sub-${c.key}-new`} name="key" placeholder="new-key" className={`${cell} font-mono`} required pattern="[a-z0-9][a-z0-9\-]*" /></td>
                      <td className="p-1"><input form={`sub-${c.key}-new`} name="ko" placeholder="한국어 이름" className={cell} required /></td>
                      <td className="p-1"><input form={`sub-${c.key}-new`} name="en" placeholder="English" className={cell} /></td>
                      <td className="p-1" colSpan={2} />
                      <td className="p-1 text-right"><button form={`sub-${c.key}-new`} disabled={pending} className="rounded-md bg-forest-800 px-3 py-1 text-xs text-ivory-50">+ 추가</button></td>
                    </tr>
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
