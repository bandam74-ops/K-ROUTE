"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { PhotoMeta } from "@/lib/types";
import { deletePhoto, uploadPhoto } from "@/server/actions/admin";

const LICENSES = [
  "직접 촬영 (본인 저작물)",
  "공공누리 제1유형 (출처표시)",
  "공공누리 제2유형 (출처표시·상업적 이용금지)",
  "공공누리 제3유형 (출처표시·변경금지)",
  "공공누리 제4유형 (출처표시·상업적 이용금지·변경금지)",
  "CC BY",
  "CC BY-SA",
  "CC0 (퍼블릭 도메인)",
  "저작권자 사용 허락",
];

/** 장소 사진 등록 — 사용 권한(라이선스) 확인 없이는 업로드할 수 없다 */
export default function PhotoManager({ placeId, photos }: { placeId: string; photos: PhotoMeta[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = "w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-sm";

  function upload(form: FormData) {
    start(async () => {
      const r = await uploadPhoto(form);
      setMsg(r.ok ? { ok: true, text: r.message ?? "" } : { ok: false, text: r.error });
      if (r.ok) {
        formRef.current?.reset();
        router.refresh();
      }
    });
  }

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
      <h2 className="font-semibold text-forest-900">사진 <span className="text-xs font-normal text-ink-400">— 첫 번째 사진이 대표 사진으로 쓰입니다</span></h2>
      {photos.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((ph, i) => (
            <li key={ph.id} className="overflow-hidden rounded-xl ring-1 ring-ivory-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${ph.id}`} alt="" className="aspect-[4/3] w-full object-cover" />
              <div className="space-y-0.5 p-2 text-[11px] text-ink-600">
                {i === 0 && <span className="rounded bg-gold-500 px-1 text-white">대표</span>}
                <p>{ph.license}</p>
                {ph.credit && <p>© {ph.credit}</p>}
                <button
                  disabled={pending}
                  onClick={() => confirm("이 사진을 삭제할까요?") && start(async () => { await deletePhoto(ph.id); router.refresh(); })}
                  className="text-red-700 underline"
                >
                  삭제
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-400">등록된 사진이 없습니다. 사진이 없으면 카테고리 일러스트가 표시됩니다.</p>
      )}
      <form ref={formRef} action={upload} className="grid gap-3 rounded-xl bg-ivory-50 p-4 sm:grid-cols-2">
        <input type="hidden" name="placeId" value={placeId} />
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-ink-600">사진 파일 (JPG·PNG·WEBP, 4MB 이하)</label>
          <input name="file" type="file" accept="image/jpeg,image/png,image/webp" required className="text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-600">사용 권한 *</label>
          <select name="license" required defaultValue="" className={field}>
            <option value="" disabled>선택</option>
            {LICENSES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-600">저작자 / 출처 표시</label>
          <input name="credit" className={field} placeholder="예: 한국관광공사, 홍길동" />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-ink-600">원본 주소 (선택)</label>
          <input name="sourceUrl" className={field} placeholder="https://" />
        </div>
        <label className="flex items-center gap-2 text-xs text-ink-600 sm:col-span-2">
          <input type="checkbox" required className="accent-forest-700" /> 이 사진을 K-ROUTE에 게시할 권한이 있음을 확인했습니다.
        </label>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button disabled={pending} className="rounded-full bg-forest-800 px-5 py-2 text-sm font-semibold text-ivory-50 disabled:opacity-60">{pending ? "올리는 중…" : "사진 등록"}</button>
          {msg && <span className={`text-sm ${msg.ok ? "text-forest-700" : "text-red-700"}`}>{msg.text}</span>}
        </div>
      </form>
    </section>
  );
}
