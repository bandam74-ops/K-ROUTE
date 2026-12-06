"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { usePrefs } from "@/lib/prefs";
import { DEFAULT_PROFILE } from "@/lib/profile";
import { suggestFromReview, type Review } from "@/lib/review";
import type { Place } from "@/lib/types";
import { deleteReview, saveReview } from "@/server/actions/reviews";

/**
 * MY REVIEW — 방문 후 나만의 평가. 본인만 볼 수 있고 방문객 평점에 합산되지 않는다.
 * 저장 후 취향 학습 제안을 보여주고, 사용자가 고른 것만 취향 기록에 반영한다.
 */
export default function ReviewPanel({ place }: { place: Place }) {
  const { user, reviews, setReviews, locale, addEntry, subText } = usePrefs();
  const ko = locale === "ko";
  const existing = reviews.find((r) => r.placeId === place.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Review>(existing ?? { placeId: place.id, rating: 0, criteria: {}, important: [], note: "", revisit: false, visitedOn: new Date().toISOString().slice(0, 10) });
  const [suggest, setSuggest] = useState<ReturnType<typeof suggestFromReview> | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const criteria = DEFAULT_PROFILE[place.category].criteria;

  if (place.status === "sample") return null;

  const box = "rounded-2xl bg-white p-6 ring-1 ring-ivory-200";
  const head = (
    <>
      <div className="text-xs tracking-[0.25em] text-gold-600">MY REVIEW</div>
      <h2 className="font-semibold text-forest-900">{ko ? "나의 방문 후기" : "My review"}</h2>
    </>
  );

  if (!user) {
    return (
      <section className={box}>
        {head}
        <p className="mt-2 text-sm text-ink-600">{ko ? "다녀온 곳을 평가하면 다음 추천에 반영할 수 있어요. 후기는 본인만 볼 수 있습니다." : "Rate places you visited to improve recommendations. Only you can see it."}</p>
        <Link href={`/login?next=/place/${place.id}`} className="mt-3 inline-block rounded-full bg-forest-800 px-4 py-2 text-sm text-ivory-50">{ko ? "로그인하고 후기 남기기" : "Log in to review"}</Link>
      </section>
    );
  }

  function save() {
    start(async () => {
      const r = await saveReview(draft);
      if (!r.ok) return setMsg(r.error);
      setReviews(r.reviews);
      setEditing(false);
      setMsg(ko ? "저장했습니다. ‘방문 완료’ 폴더에도 담았어요." : "Saved and added to 'Visited'.");
      const s = suggestFromReview(place, draft, subText);
      setSuggest(s.length ? s : null);
      setPicked(new Set(s.map((f) => f.id)));
    });
  }

  function learn() {
    if (!suggest) return;
    addEntry(`[방문 후기] ${place.name.ko} ★${draft.rating}${draft.note ? ` — ${draft.note.slice(0, 200)}` : ""}`, suggest.filter((f) => picked.has(f.id)));
    setSuggest(null);
    setMsg(ko ? "취향에 반영했습니다. MY STYLE에서 확인·삭제할 수 있어요." : "Applied to your taste profile.");
  }

  const stars = (value: number, set: (v: number) => void, size = "text-2xl", label = "") => (
    <span className="inline-flex" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}`} onClick={() => set(n)} className={`${size} leading-none ${n <= value ? "text-gold-500" : "text-ivory-300"}`}>★</button>
      ))}
    </span>
  );

  return (
    <section className={box}>
      {head}
      {existing && !editing ? (
        <div className="mt-2 text-sm">
          <p><span className="text-gold-500">{"★".repeat(existing.rating)}</span><span className="text-ivory-300">{"★".repeat(5 - existing.rating)}</span> {existing.visitedOn && <span className="text-xs text-ink-400">· {existing.visitedOn} {ko ? "방문" : "visited"}</span>}{existing.revisit && <span className="ml-1 rounded bg-forest-100 px-1.5 text-[11px] text-forest-800">{ko ? "다시 가고 싶음" : "Would revisit"}</span>}</p>
          {existing.note && <p className="mt-1 whitespace-pre-wrap text-ink-600">{existing.note}</p>}
          <div className="mt-2 flex gap-3 text-xs">
            <button onClick={() => { setDraft(existing); setEditing(true); }} className="text-forest-700 underline">{ko ? "수정" : "Edit"}</button>
            <button onClick={() => confirm(ko ? "후기를 삭제할까요?" : "Delete review?") && start(async () => { const r = await deleteReview(place.id); if (r.ok) setReviews(r.reviews); })} className="text-red-700 underline">{ko ? "삭제" : "Delete"}</button>
          </div>
        </div>
      ) : !editing ? (
        <button onClick={() => setEditing(true)} className="mt-3 rounded-full bg-forest-800 px-4 py-2 text-sm text-ivory-50">{ko ? "다녀왔어요 — 후기 남기기" : "I visited — write a review"}</button>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <div>{stars(draft.rating, (v) => setDraft({ ...draft, rating: v }), "text-3xl", ko ? "전체 만족도" : "Overall")}</div>
          <div className="space-y-1">
            <p className="text-xs text-ink-600">{ko ? "기준별 만족도 (선택)" : "By criterion (optional)"}</p>
            {criteria.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-2">
                <span className="text-xs">{c.label[locale]}</span>
                {stars(draft.criteria[c.key] ?? 0, (v) => setDraft({ ...draft, criteria: { ...draft.criteria, [c.key]: v } }), "text-lg", c.label[locale])}
              </div>
            ))}
          </div>
          <div>
            <p className="text-xs text-ink-600">{ko ? "이번 방문에서 중요했던 점" : "What mattered most"}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {criteria.map((c) => {
                const on = draft.important.includes(c.key);
                return <button key={c.key} type="button" onClick={() => setDraft({ ...draft, important: on ? draft.important.filter((k) => k !== c.key) : [...draft.important, c.key] })} className={`rounded-full px-2.5 py-1 text-xs ring-1 ${on ? "bg-forest-800 text-ivory-50 ring-forest-800" : "ring-ivory-300"}`}>{c.label[locale]}</button>;
              })}
            </div>
          </div>
          <textarea value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} rows={3} maxLength={2000} placeholder={ko ? "메모 (본인만 볼 수 있음)" : "Notes (private)"} className="w-full rounded-xl border border-ivory-300 px-3 py-2" />
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={draft.revisit} onChange={(e) => setDraft({ ...draft, revisit: e.target.checked })} />{ko ? "다시 가고 싶음" : "Would revisit"}</label>
            <input type="date" value={draft.visitedOn ?? ""} onChange={(e) => setDraft({ ...draft, visitedOn: e.target.value || null })} className="rounded-lg border border-ivory-300 px-2 py-1 text-xs" />
          </div>
          <div className="flex gap-2">
            <button disabled={pending || draft.rating < 1} onClick={save} className="rounded-full bg-gold-500 px-4 py-2 font-semibold text-forest-950 disabled:opacity-50">{ko ? "저장" : "Save"}</button>
            <button onClick={() => setEditing(false)} className="text-ink-600 underline">{ko ? "취소" : "Cancel"}</button>
          </div>
        </div>
      )}
      {msg && <p className="mt-2 text-xs text-forest-700" role="status">{msg}</p>}
      {suggest && (
        <div className="mt-3 rounded-xl bg-ivory-50 p-3 text-sm">
          <p className="font-semibold text-forest-900">{ko ? "이 후기로 취향을 이렇게 조정할까요? 맞는 것만 고르세요." : "Adjust your taste from this review?"}</p>
          <ul className="mt-2 space-y-1">
            {suggest.map((f) => (
              <li key={f.id}>
                <label className="flex gap-2 text-xs">
                  <input type="checkbox" checked={picked.has(f.id)} onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })} />
                  <span><strong>{f.label[locale]}</strong> → {f.explain[locale]}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <button disabled={picked.size === 0} onClick={learn} className="rounded-full bg-forest-800 px-3 py-1.5 text-xs text-ivory-50 disabled:opacity-50">{ko ? `선택한 ${picked.size}개 반영` : `Apply ${picked.size}`}</button>
            <button onClick={() => setSuggest(null)} className="text-xs text-ink-600 underline">{ko ? "반영하지 않음" : "Skip"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
