"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { applyCoords, applyFactCheck, factCheckAction, findCoords, type CoordCandidate } from "@/server/actions/ai";
import type { FactCheckResult, FactProposal } from "@/server/ai";

const FIELD_LABEL: Record<string, string> = { address: "주소", phone: "전화번호", hours: "영업시간", closed: "휴무일", website: "홈페이지", price: "가격", menu: "대표 메뉴", parking: "주차", reservation: "예약" };

/** 관리자: AI 웹 검색으로 최신 정보 확인 + 좌표 찾기. 모든 제안은 항목별로 선택해야 반영된다. */
export default function PlaceCheckPanel({ placeId, current, aiEnabled, searchEnabled, hasCoords }: { placeId: string; current: Record<string, string>; aiEnabled: boolean; searchEnabled: boolean; hasCoords: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [coords, setCoords] = useState<{ list: CoordCandidate[]; notes: string[] } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const check = () => start(async () => {
    setMsg(null);
    const r = await factCheckAction(placeId);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setResult(r.result);
    setPicked(new Set());
  });
  const apply = () => start(async () => {
    if (!result) return;
    const sel: FactProposal[] = result.proposals.filter((_, i) => picked.has(i));
    const r = await applyFactCheck(placeId, sel);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setResult(null); router.refresh(); }
  });
  const lookup = () => start(async () => {
    setMsg(null);
    const r = await findCoords(placeId);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setCoords({ list: r.candidates, notes: r.notes });
  });

  return (
    <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
      <h2 className="font-semibold text-forest-900">최신 정보 확인 <span className="text-xs font-normal text-ink-400">— 반영해도 상태는 자동으로 ‘검증됨’이 되지 않습니다</span></h2>
      <div className="flex flex-wrap gap-2">
        <button disabled={pending || !aiEnabled} onClick={check} className="rounded-full bg-forest-800 px-4 py-2 text-sm font-semibold text-ivory-50 disabled:opacity-50">
          {pending ? "확인 중… (최대 1~2분)" : "AI 웹 검색으로 확인"}
        </button>
        <button disabled={pending || !searchEnabled} onClick={lookup} className="rounded-full px-4 py-2 text-sm ring-1 ring-ivory-300 disabled:opacity-50">
          {hasCoords ? "좌표 다시 찾기" : "좌표 찾기"} (카카오·TourAPI·네이버)
        </button>
      </div>
      {!aiEnabled && <p className="text-xs text-ink-400">AI 확인: 설정 필요 — ANTHROPIC_API_KEY</p>}
      {!searchEnabled && <p className="text-xs text-ink-400">좌표 찾기: 설정 필요 — KAKAO_REST_API_KEY 또는 TOURAPI_SERVICE_KEY 또는 NAVER_SEARCH_CLIENT_ID/SECRET</p>}
      {msg && <p className={`text-sm ${msg.ok ? "text-forest-700" : "text-red-700"}`}>{msg.text}</p>}

      {result && (
        <div className="space-y-2 rounded-xl bg-ivory-50 p-4 text-sm">
          <p>
            운영 상태: <strong>{result.status === "operating" ? "운영 중 확인" : result.status === "closed" ? "폐업·휴업 가능성" : "판단 불가"}</strong> · {result.summary}
          </p>
          {result.dropped > 0 && <p className="text-xs text-amber-800">출처가 실제 검색 결과와 일치하지 않는 {result.dropped}개 항목은 제외했습니다.</p>}
          {result.proposals.length === 0 ? (
            <p className="text-ink-400">출처가 확인된 제안이 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {result.proposals.map((p, i) => (
                <li key={i}>
                  <label className="flex gap-2">
                    <input type="checkbox" checked={picked.has(i)} onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })} />
                    <span>
                      <strong>{FIELD_LABEL[p.field]}</strong>: {p.value}
                      <span className="block text-xs text-ink-400">현재: {current[p.field] || "없음"} · 출처: <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="underline">{p.sourceTitle || p.sourceUrl}</a>{p.note && ` · ${p.note}`}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button disabled={pending || picked.size === 0} onClick={apply} className="rounded-full bg-gold-500 px-4 py-1.5 text-sm font-semibold text-forest-950 disabled:opacity-50">선택한 {picked.size}개 반영</button>
            <button onClick={() => setResult(null)} className="text-sm text-ink-600 underline">닫기</button>
          </div>
        </div>
      )}

      {coords && (
        <div className="space-y-2 rounded-xl bg-ivory-50 p-4 text-sm">
          {coords.notes.map((n) => <p key={n} className="text-xs text-amber-800">{n}</p>)}
          {coords.list.length === 0 ? <p className="text-ink-400">좌표 후보를 찾지 못했습니다.</p> : (
            <ul className="space-y-1">
              {coords.list.map((c, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className={c.nameMatch ? "font-semibold" : "text-ink-600"}>{c.name}</span>
                  <span className="text-xs text-ink-400">{c.address} · {c.sourceLabel} · {c.lat.toFixed(5)}, {c.lng.toFixed(5)}</span>
                  {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="text-xs underline">확인 ↗</a>}
                  <button disabled={pending} onClick={() => start(async () => { const r = await applyCoords(placeId, c); setMsg({ ok: r.ok, text: r.message }); if (r.ok) { setCoords(null); router.refresh(); } })} className="rounded-full px-2 py-0.5 text-xs ring-1 ring-forest-700 text-forest-800">이 좌표 사용</button>
                </li>
              ))}
            </ul>
          )}
          <button onClick={() => setCoords(null)} className="text-sm text-ink-600 underline">닫기</button>
        </div>
      )}
    </section>
  );
}
