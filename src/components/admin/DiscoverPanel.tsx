"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORIES } from "@/lib/categories";
import { REGIONS } from "@/lib/regions";
import type { CategoryKey } from "@/lib/types";
import { approveCandidate, clearRejected, mergeCandidate, rejectCandidate, runDiscovery } from "@/server/actions/discover";
import type { Candidate, Duplicate } from "@/server/discovery";
import type { ProviderKey } from "@/server/providers";

type Prov = { key: ProviderKey; label: string; env: string; configured: boolean };
type Row = Candidate & { dupes: Duplicate[] };

const STATUS_TABS = [["new", "새 후보"], ["approved", "등록됨"], ["merged", "합침"], ["rejected", "제외"], ["all", "전체"]] as const;

export default function DiscoverPanel({ providers, status, candidates, places }: { providers: Prov[]; aiEnabled: boolean; status: string; candidates: Row[]; places: { id: string; name: string; sigungu: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [keyword, setKeyword] = useState("");
  const [chosen, setChosen] = useState<Set<ProviderKey>>(new Set(providers.filter((p) => p.configured).map((p) => p.key)));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const anyConfigured = providers.some((p) => p.configured);

  function search(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await runDiscovery(keyword, [...chosen]);
      const text = `검색 결과 ${r.found}건 · 새 후보 ${r.saved}건${r.errors.length ? ` · ${r.errors.join(" / ")}` : ""}`;
      setMsg({ ok: r.ok, text });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">연동 상태</h2>
        <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
          {providers.map((p) => (
            <li key={p.key} className={`rounded-xl px-3 py-2 ring-1 ${p.configured ? "bg-forest-100 ring-forest-100" : "bg-ivory-100 ring-ivory-300"}`}>
              <div className="font-semibold">{p.label}</div>
              <div className={`text-xs ${p.configured ? "text-forest-700" : "text-ink-400"}`}>{p.configured ? "연결됨" : `설정 필요 — ${p.env}`}</div>
            </li>
          ))}
        </ul>
        {!anyConfigured && <p className="mt-3 text-xs text-amber-800">API 키가 하나도 설정되지 않아 검색할 수 없습니다. 설정 방법은 docs/DEPLOY.md ‘3차 외부 연동’을 참고하세요.</p>}
        <form onSubmit={search} className="mt-4 flex flex-wrap items-center gap-2">
          <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="예: 천안 어죽, 아산 온천, 태안 해수욕장" className="min-w-0 flex-1 rounded-lg border border-ivory-300 px-3 py-2 text-sm" />
          {providers.map((p) => (
            <label key={p.key} className={`flex items-center gap-1 text-xs ${p.configured ? "" : "opacity-40"}`}>
              <input type="checkbox" disabled={!p.configured} checked={chosen.has(p.key)} onChange={() => setChosen((s) => { const n = new Set(s); if (n.has(p.key)) n.delete(p.key); else n.add(p.key); return n; })} />
              {p.label.replace("한국관광공사 ", "")}
            </label>
          ))}
          <button disabled={pending || !anyConfigured || chosen.size === 0 || keyword.trim().length < 2} className="rounded-full bg-forest-800 px-5 py-2 text-sm font-semibold text-ivory-50 disabled:opacity-50">
            {pending ? "검색 중…" : "후보 검색"}
          </button>
        </form>
        {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-forest-700" : "text-red-700"}`}>{msg.text}</p>}
      </section>

      <nav className="flex flex-wrap gap-1 text-sm">
        {STATUS_TABS.map(([k, l]) => (
          <Link key={k} href={`/admin/discover?status=${k}`} className={`rounded-full px-3 py-1 ${status === k ? "bg-forest-800 text-ivory-50" : "bg-white ring-1 ring-ivory-300"}`}>{l}</Link>
        ))}
        {status === "rejected" && candidates.length > 0 && (
          <button onClick={() => confirm("제외한 후보를 모두 지울까요?") && start(async () => { await clearRejected(); router.refresh(); })} className="ml-auto text-xs text-red-700 underline">제외 목록 비우기</button>
        )}
      </nav>

      {candidates.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-ink-400 ring-1 ring-ivory-200">후보가 없습니다.</p>
      ) : (
        <ul className="space-y-3">
          {candidates.map((c) => <CandidateRow key={c.id} c={c} places={places} onDone={(t) => { setMsg(t); router.refresh(); }} />)}
        </ul>
      )}
    </div>
  );
}

function CandidateRow({ c, places, onDone }: { c: Row; places: { id: string; name: string; sigungu: string }[]; onDone: (m: { ok: boolean; text: string }) => void }) {
  const [pending, start] = useTransition();
  const [category, setCategory] = useState<CategoryKey | "">(c.category ?? "");
  const [sido, setSido] = useState(c.sido);
  const [sigungu, setSigungu] = useState(c.sigungu);
  const [importImage, setImportImage] = useState(Boolean(c.imageLicense));
  // 목록이 새로고침되어 중복 후보가 생기면(예: 같은 장소를 방금 등록) 그 장소를 기본 선택
  const [mergePick, setMergeTo] = useState("");
  const mergeTo = mergePick || (c.dupes.find((d) => d.kind === "place")?.id ?? "");
  const field = "rounded-lg border border-ivory-300 bg-white px-2 py-1 text-xs";
  const sigunguOptions = REGIONS.find((r) => r.key === sido)?.sigungu ?? [];

  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-ivory-200">
      <div className="flex flex-wrap items-start gap-3">
        {c.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.imageUrl} alt="" className="h-16 w-20 rounded-lg object-cover" />
        )}
        <div className="min-w-0 flex-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-forest-900">{c.name}</strong>
            <span className="rounded bg-ivory-200 px-1.5 text-[11px]">{c.source}</span>
            <span className="text-[11px] text-ink-400">{c.sourceCategory}</span>
            {c.status !== "new" && <span className="rounded bg-forest-100 px-1.5 text-[11px] text-forest-800">{c.status}{c.placeId && <> → <Link className="underline" href={`/admin/places/${c.placeId}`}>{c.placeId}</Link></>}</span>}
          </div>
          <p className="text-xs text-ink-600">{c.address || "주소 없음"} {c.phone && `· ${c.phone}`} {c.lat !== null ? "· 좌표 있음" : "· 좌표 없음"}</p>
          <p className="text-[11px] text-ink-400">검색어 ‘{c.query}’ · {c.fetchedAt.slice(0, 10)} 조회 {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="underline">원문 보기 ↗</a>} {c.imageLicense && `· 사진: ${c.imageLicense}`}</p>
          {c.dupes.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-xs text-amber-800">
              {c.dupes.map((d) => <li key={d.kind + d.id}>⚠ 중복 가능: {d.kind === "place" ? <Link href={`/admin/places/${d.id}`} className="underline">{d.name}</Link> : d.name} ({d.reason})</li>)}
            </ul>
          )}
        </div>
      </div>
      {c.status === "new" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ivory-200 pt-3">
          <select value={category} onChange={(e) => setCategory(e.target.value as CategoryKey)} className={field}>
            <option value="">카테고리</option>
            {CATEGORIES.map((x) => <option key={x.key} value={x.key}>{x.code} {x.label.ko}</option>)}
          </select>
          <select value={sido} onChange={(e) => { setSido(e.target.value); setSigungu(""); }} className={field}>
            <option value="">시·도</option>
            {REGIONS.map((r) => <option key={r.key} value={r.key}>{r.key}</option>)}
          </select>
          {sigunguOptions.length > 0 ? (
            <select value={sigungu} onChange={(e) => setSigungu(e.target.value)} className={field}>
              <option value="">시·군·구</option>
              {sigunguOptions.map((g) => <option key={g.key} value={g.key}>{g.key}</option>)}
              {sigungu && !sigunguOptions.some((g) => g.key === sigungu) && <option value={sigungu}>{sigungu}</option>}
            </select>
          ) : (
            <input value={sigungu} onChange={(e) => setSigungu(e.target.value)} placeholder="시·군·구" className={`${field} w-24`} />
          )}
          {c.imageLicense && <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={importImage} onChange={(e) => setImportImage(e.target.checked)} />공공누리 사진 가져오기</label>}
          <button disabled={pending || !category} onClick={() => start(async () => { const r = await approveCandidate(c.id, { category: category as CategoryKey, sido, sigungu, importImage }); onDone(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error }); })} className="rounded-full bg-forest-800 px-4 py-1.5 text-xs font-semibold text-ivory-50 disabled:opacity-50">미확인 장소로 등록</button>
          <span className="mx-1 text-ink-300">|</span>
          <select value={mergeTo} onChange={(e) => setMergeTo(e.target.value)} className={`${field} max-w-[12rem]`}>
            <option value="">기존 장소 선택</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sigungu})</option>)}
          </select>
          <button disabled={pending || !mergeTo} onClick={() => start(async () => { const r = await mergeCandidate(c.id, mergeTo); onDone(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error }); })} className="rounded-full px-3 py-1.5 text-xs ring-1 ring-ivory-300 disabled:opacity-50">기존 장소에 합치기</button>
          <button disabled={pending} onClick={() => start(async () => { const r = await rejectCandidate(c.id); onDone(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error }); })} className="ml-auto text-xs text-red-700 underline">제외</button>
        </div>
      )}
    </li>
  );
}
