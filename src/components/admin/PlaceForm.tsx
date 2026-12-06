"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { usePrefs } from "@/lib/prefs";
import { DEFAULT_PROFILE } from "@/lib/profile";
import { REGIONS } from "@/lib/regions";
import type { CategoryKey, DataStatus, Place, Source, Text } from "@/lib/types";
import { deletePlace, savePlace } from "@/server/actions/admin";

type TextKey = "name" | "summary" | "reason" | "menu" | "price" | "hours" | "closed" | "parking" | "reservation";

const EMPTY: Omit<Place, "id"> & { id: string } = {
  id: "",
  status: "unverified",
  category: "eat",
  subcategories: [],
  name: { ko: "", en: "" },
  region: { sido: "충남", sigungu: "" },
  summary: { ko: "", en: "" },
  reason: { ko: "", en: "" },
  attributes: {},
  tags: [],
  sources: [],
  verifiedAt: null,
};

export default function PlaceForm({ initial }: { initial: Place | null }) {
  const router = useRouter();
  const { categories } = usePrefs();
  const [p, setP] = useState<typeof EMPTY>(initial ? { ...EMPTY, ...initial } : EMPTY);
  const [tagsKo, setTagsKo] = useState(p.tags.map((t) => t.ko).join(", "));
  const [tagsEn, setTagsEn] = useState(p.tags.map((t) => t.en).join(", "));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const cat = categories.find((c) => c.key === p.category)!;
  const sido = REGIONS.find((r) => r.key === p.region.sido);
  const criteria = DEFAULT_PROFILE[p.category].criteria;
  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setP((x) => ({ ...x, [k]: v }));
  const setText = (k: TextKey, lang: keyof Text, v: string) => setP((x) => ({ ...x, [k]: { ko: "", en: "", ...(x[k] as Text | undefined), [lang]: v } }));

  const field = "w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-sm outline-none focus:border-gold-500";
  const label = "mb-1 block text-xs font-semibold text-ink-600";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const ko = tagsKo.split(",").map((s) => s.trim()).filter(Boolean);
    const en = tagsEn.split(",").map((s) => s.trim());
    const tags = ko.map((k, i) => ({ ko: k, en: en[i] || k }));
    start(async () => {
      const r = await savePlace({ ...p, tags }, initial?.id ?? null);
      if (r.ok) {
        setMsg({ ok: true, text: r.message ?? "저장했습니다." });
        if (!initial) router.push(`/admin/places/${r.id}`);
        router.refresh();
      } else setMsg({ ok: false, text: r.error });
    });
  }

  function remove() {
    if (!initial || !confirm(`‘${initial.name.ko}’을(를) 삭제할까요? 사진과 사용자들의 MY PICK 저장도 함께 삭제됩니다.`)) return;
    start(async () => {
      const r = await deletePlace(initial.id);
      if (r.ok) {
        router.push("/admin/places");
        router.refresh();
      } else setMsg({ ok: false, text: r.error });
    });
  }

  const bi = (k: TextKey, title: string, opts: { area?: boolean; required?: boolean } = {}) => {
    const v = (p[k] as Text | undefined) ?? { ko: "", en: "" };
    const Input = opts.area ? "textarea" : "input";
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className={label}>{title} (한국어){opts.required && " *"}</label>
          <Input className={field} rows={opts.area ? 3 : undefined} value={v.ko} required={opts.required} onChange={(e) => setText(k, "ko", e.target.value)} />
        </div>
        <div>
          <label className={label}>{title} (English)</label>
          <Input className={field} rows={opts.area ? 3 : undefined} value={v.en} onChange={(e) => setText(k, "en", e.target.value)} />
        </div>
      </div>
    );
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">기본 정보</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={label}>데이터 상태 *</label>
            <select className={field} value={p.status} onChange={(e) => set("status", e.target.value as DataStatus)}>
              <option value="verified">검증됨 — 출처·확인일 필수</option>
              <option value="unverified">세부정보 미검증 — 실존 장소</option>
              <option value="sample">예시 데이터 — 가상의 장소</option>
            </select>
          </div>
          <div>
            <label className={label}>분야 *</label>
            <select className={field} value={p.category} onChange={(e) => setP((x) => ({ ...x, category: e.target.value as CategoryKey, subcategories: [], attributes: {} }))}>
              {categories.map((c) => <option key={c.key} value={c.key}>{c.code} · {c.label.ko}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>ID (영문, 생성 후 변경 불가)</label>
            <input className={field} value={p.id} disabled={Boolean(initial)} placeholder="비우면 영문 이름으로 자동 생성" onChange={(e) => set("id", e.target.value.toLowerCase())} />
          </div>
        </div>
        {p.status === "sample" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">예시 데이터는 지도·전화·홈페이지 링크가 표시되지 않으며 ID 앞에 sample- 이 붙습니다.</p>}
        {bi("name", "장소명", { required: true })}
        {bi("summary", "요약", { area: true, required: true })}
        {bi("reason", "추천 이유 (취향과의 연결)", { area: true })}
        <div>
          <span className={label}>세부 카테고리</span>
          <div className="flex flex-wrap gap-2">
            {cat.subcategories.map((s) => (
              <label key={s.key} className="flex items-center gap-1 rounded-full bg-ivory-100 px-3 py-1 text-sm">
                <input
                  type="checkbox"
                  className="accent-forest-700"
                  checked={p.subcategories.includes(s.key)}
                  onChange={(e) => set("subcategories", e.target.checked ? [...p.subcategories, s.key] : p.subcategories.filter((k) => k !== s.key))}
                />
                {s.label.ko}
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">위치</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={label}>시·도 *</label>
            <select className={field} value={p.region.sido} onChange={(e) => set("region", { sido: e.target.value, sigungu: "" })}>
              {REGIONS.map((r) => <option key={r.key} value={r.key}>{r.key}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>시·군·구 *</label>
            {sido && sido.sigungu.length > 0 ? (
              <select className={field} value={p.region.sigungu} required onChange={(e) => set("region", { ...p.region, sigungu: e.target.value })}>
                <option value="">선택</option>
                {sido.sigungu.map((g) => <option key={g.key} value={g.key}>{g.key}</option>)}
              </select>
            ) : (
              <input className={field} value={p.region.sigungu} required placeholder="예: 강릉시" onChange={(e) => set("region", { ...p.region, sigungu: e.target.value })} />
            )}
          </div>
          <div>
            <label className={label}>주소</label>
            <input className={field} value={p.address ?? ""} onChange={(e) => set("address", e.target.value)} />
          </div>
          <div>
            <label className={label}>위도 (선택)</label>
            <input className={field} inputMode="decimal" value={p.coords?.lat ?? ""} onChange={(e) => set("coords", { lat: Number(e.target.value), lng: p.coords?.lng ?? 0 })} />
          </div>
          <div>
            <label className={label}>경도 (선택)</label>
            <input className={field} inputMode="decimal" value={p.coords?.lng ?? ""} onChange={(e) => set("coords", { lat: p.coords?.lat ?? 0, lng: Number(e.target.value) })} />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">이용 정보 <span className="text-xs font-normal text-ink-400">— 확인된 내용만 입력하세요. 비우면 ‘미확인’으로 표시됩니다.</span></h2>
        {bi("menu", "대표 메뉴")}
        {bi("price", "가격")}
        {bi("hours", "영업시간")}
        {bi("closed", "휴무일")}
        {bi("parking", "주차")}
        {bi("reservation", "예약 방법")}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label}>전화번호</label>
            <input className={field} value={p.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
          </div>
          <div>
            <label className={label}>공식 홈페이지 / 예약 페이지</label>
            <input className={field} type="url" value={p.website ?? ""} onChange={(e) => set("website", e.target.value)} placeholder="https://" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label}>태그 (한국어, 쉼표 구분)</label>
            <input className={field} value={tagsKo} onChange={(e) => setTagsKo(e.target.value)} />
          </div>
          <div>
            <label className={label}>Tags (English, same order)</label>
            <input className={field} value={tagsEn} onChange={(e) => setTagsEn(e.target.value)} />
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">취향 적합도 속성값 <span className="text-xs font-normal text-ink-400">— 0~100, 비우면 ‘미평가’로 산출에서 제외</span></h2>
        <div className="grid gap-3 sm:grid-cols-4">
          {criteria.map((c) => (
            <div key={c.key}>
              <label className={label}>{c.label.ko} ({c.weight}%)</label>
              <input
                className={field}
                type="number"
                min={0}
                max={100}
                value={p.attributes[c.key] ?? ""}
                onChange={(e) => set("attributes", { ...p.attributes, [c.key]: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">정보 출처 · 최종 확인</h2>
        {p.sources.map((s, i) => (
          <div key={i} className="flex gap-2">
            <input className={field} placeholder="출처 이름 (예: 공식 홈페이지, 직접 방문)" value={s.label} onChange={(e) => set("sources", p.sources.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input className={field} placeholder="https:// (선택)" value={s.url ?? ""} onChange={(e) => set("sources", p.sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <button type="button" onClick={() => set("sources", p.sources.filter((_, j) => j !== i))} className="px-2 text-red-700">✕</button>
          </div>
        ))}
        <button type="button" onClick={() => set("sources", [...p.sources, { label: "", url: "" } as Source])} className="rounded-lg bg-ivory-100 px-3 py-1.5 text-sm">+ 출처 추가</button>
        <div className="max-w-xs">
          <label className={label}>최종 확인 날짜</label>
          <input className={field} type="date" value={p.verifiedAt ?? ""} onChange={(e) => set("verifiedAt", e.target.value || null)} />
        </div>
      </section>

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-forest-900/95 p-3 shadow-xl">
        <button disabled={pending} className="rounded-full bg-gold-500 px-6 py-2.5 font-semibold text-forest-950 disabled:opacity-60">{pending ? "저장 중…" : initial ? "변경 사항 저장" : "등록"}</button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-gold-300" : "text-red-300"}`}>{msg.text}</span>}
        {initial && <button type="button" onClick={remove} disabled={pending} className="ml-auto rounded-full px-4 py-2 text-sm text-red-300 ring-1 ring-red-300/50">삭제</button>}
      </div>
    </form>
  );
}
