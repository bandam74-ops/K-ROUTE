"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { restoreBackup } from "@/server/actions/admin";

export default function RestoreForm() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-red-200">
      <h2 className="font-semibold text-red-800">백업에서 복구</h2>
      <p className="mt-1 text-sm text-ink-600">현재 장소·세부 카테고리·사진이 백업 파일 내용으로 <strong>교체</strong>됩니다. 백업에 없는 장소는 삭제되고, 그 장소를 저장한 사용자들의 MY PICK 항목도 함께 사라집니다. 파일 전체를 먼저 검증하며, 오류가 있으면 아무것도 바뀌지 않습니다.</p>
      <form
        action={(f) => {
          if (!confirm("정말 복구할까요? 현재 콘텐츠가 백업 내용으로 교체됩니다.")) return;
          start(async () => {
            const r = await restoreBackup(f);
            setMsg(r.ok ? { ok: true, text: r.message ?? "" } : { ok: false, text: r.error });
            if (r.ok) router.refresh();
          });
        }}
        className="mt-3 flex flex-wrap items-center gap-3"
      >
        <input name="file" type="file" accept="application/json,.json" required className="text-sm" />
        <button disabled={pending} className="rounded-full bg-red-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{pending ? "복구 중…" : "복구 실행"}</button>
      </form>
      {msg && <p role="status" className={`mt-2 text-sm ${msg.ok ? "text-forest-700" : "text-red-700"}`}>{msg.text}</p>}
    </section>
  );
}
