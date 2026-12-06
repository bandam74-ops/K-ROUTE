"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyze, type Insight } from "@/lib/analyzer";
import { usePrefs } from "@/lib/prefs";
import { rankPlaces } from "@/lib/repository";
import { nextQuestion, understanding } from "@/lib/taste";
import { interpretTasteAction } from "@/server/actions/ai";

type Stage = "ask" | "review" | "applied";

/**
 * 화면 어디서나 따라다니는 "맞춤형" 버튼 + 취향 코치 패널.
 * 떠오르는 생각을 반복 입력 → 분석 결과 확인·선택 → 반영 → 추천 갱신 → 다음 질문.
 */
export default function TasteCoach() {
  const { locale, tx, coachOpen: open, setCoachOpen: setOpen, addEntry, derived, score, entries, hydrated, places, user, syncState, aiEnabled } = usePrefs();
  const ko = locale === "ko";
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("ask");
  const [insight, setInsight] = useState<Insight | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [asked, setAsked] = useState(0);
  const [prevTop, setPrevTop] = useState<string[]>([]);
  const [mode, setMode] = useState<"ai" | "rules">("rules");
  const [aiNote, setAiNote] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const useAi = aiEnabled && Boolean(user);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const level = understanding(derived);
  const question = nextQuestion(derived, asked);
  const top = useMemo(() => rankPlaces(places, score).slice(0, 3), [places, score]);

  useEffect(() => {
    if (open && stage === "ask") setTimeout(() => inputRef.current?.focus(), 50);
  }, [open, stage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  function show(result: Insight, m: "ai" | "rules", note = "") {
    setInsight(result);
    setMode(m);
    setAiNote(note);
    setSelected(new Set(result.findings.map((f) => f.id)));
    setStage("review");
  }

  /** AI 해석(로그인 + 서버 키 설정 시) → 실패하거나 찾은 것이 없으면 규칙 기반 분석으로 대체 */
  async function runAnalyze() {
    if (!text.trim() || analyzing) return;
    if (!useAi) return show(analyze(text), "rules");
    setAnalyzing(true);
    try {
      const r = await interpretTasteAction(text);
      if (r.ok && r.findings.length > 0) {
        show({ findings: r.findings, unmatched: r.unmatched }, "ai", r.dropped > 0 ? (ko ? `원문과 일치하지 않는 해석 ${r.dropped}개는 제외했어요.` : `${r.dropped} unsupported interpretations removed.`) : "");
      } else {
        show(analyze(text), "rules", r.ok ? (ko ? "AI가 찾은 취향이 없어 규칙 기반으로 분석했어요." : "AI found nothing; used rules.") : r.error);
      }
    } catch {
      show(analyze(text), "rules", ko ? "AI 연결 실패 — 규칙 기반으로 분석했어요." : "AI unavailable — used rules.");
    } finally {
      setAnalyzing(false);
    }
  }

  function apply() {
    if (!insight) return;
    setPrevTop(top.map((p) => p.id));
    addEntry(text.trim(), insight.findings.filter((f) => selected.has(f.id)));
    setText("");
    setInsight(null);
    setAsked((n) => n + 1);
    setStage("applied");
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <>
      {/* 따라다니는 버튼 */}
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="taste-coach"
        className={`fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50 flex items-center gap-2 rounded-full pl-3 pr-4 py-3 shadow-2xl ring-2 ring-gold-400 transition hover:scale-105 ${
          open ? "bg-ivory-50 text-forest-900" : "bg-forest-800 text-ivory-50"
        }`}
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gold-500 text-forest-950 text-sm">
          {open ? "✕" : "✦"}
          {!open && hydrated && entries.length === 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-gold-300" />}
        </span>
        <span className="text-sm font-bold tracking-wide">{ko ? "맞춤형" : "For Me"}</span>
        {hydrated && entries.length > 0 && !open && <span className="rounded-full bg-gold-500/90 px-1.5 text-[11px] font-bold text-forest-950">{level}%</span>}
      </button>

      {open && (
        <section
          id="taste-coach"
          role="dialog"
          aria-label={ko ? "맞춤형 취향 분석" : "Personal taste coach"}
          className="fixed inset-x-2 bottom-20 z-50 flex max-h-[calc(100dvh-6.5rem)] flex-col overflow-hidden rounded-3xl bg-ivory-50 shadow-2xl ring-1 ring-gold-400/60 sm:inset-x-auto sm:right-6 sm:w-[400px] md:bottom-24"
        >
          {/* 헤더: 이해도 */}
          <header className="bg-forest-800 px-5 py-4 text-ivory-50">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold tracking-[0.25em] text-gold-300">MY STYLE · COACH</div>
                <h2 className="font-serif text-lg">{ko ? "나를 알아가는 맞춤형 분석" : "Getting to know you"}</h2>
              </div>
              <div className="text-right">
                <div className="font-serif text-2xl text-gold-300">{level}%</div>
                <div className="text-[10px] text-ivory-300">{ko ? "이해도" : "understood"}</div>
              </div>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-forest-950">
              <div className="h-1.5 rounded-full bg-gold-400 transition-all" style={{ width: `${level}%` }} />
            </div>
            <p className="mt-1.5 text-[10px] text-ivory-300">
              {ko ? `반영된 취향 ${derived.findingCount}개 · 입력 ${entries.length}회 · 7개 주제 입력 범위 기준` : `${derived.findingCount} preferences · ${entries.length} inputs · coverage of 7 topics`}
            </p>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-sm">
            {stage === "applied" && (
              <div className="rounded-2xl bg-forest-100 p-4" role="status">
                <p className="font-semibold text-forest-800">✓ {ko ? "반영했습니다. 추천이 다시 계산되었어요." : "Applied. Recommendations updated."}</p>
                <p className="mt-2 text-xs text-ink-600">{ko ? "지금 나에게 가장 가까운 곳" : "Your closest matches now"}</p>
                <ol className="mt-1 space-y-1">
                  {top.map((p, i) => (
                    <li key={p.id} className="flex items-center justify-between gap-2">
                      <Link href={`/place/${p.id}`} onClick={() => setOpen(false)} className="truncate text-forest-900 underline-offset-2 hover:underline">
                        {i + 1}. {tx(p.name)}
                      </Link>
                      <span className="shrink-0 text-xs">
                        <strong>{p.match.score}</strong>
                        {p.match.bonus !== 0 && <span className={p.match.bonus > 0 ? "text-forest-700" : "text-red-700"}> ({p.match.bonus > 0 ? "+" : ""}{p.match.bonus})</span>}
                        {!prevTop.includes(p.id) && <span className="ml-1 rounded bg-gold-500 px-1 text-[10px] text-white">NEW</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {(stage === "ask" || stage === "applied") && (
              <>
                <div className="flex gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-500 text-forest-950">✦</span>
                  <div className="rounded-2xl rounded-tl-sm bg-white p-3 ring-1 ring-ivory-200">
                    <p className="text-forest-900">{tx(question.q)}</p>
                    <p className="mt-1 text-[11px] text-ink-400">{ko ? "떠오르는 대로 자유롭게 적어 주세요. 좋아하는 것도, 싫은 것도 좋아요." : "Write freely — likes and dislikes both help."}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {question.examples.map((ex) => (
                    <button key={ex.ko} onClick={() => setText((t) => (t ? `${t} ${tx(ex)}` : tx(ex)))} className="rounded-full bg-white px-2.5 py-1 text-xs text-ink-600 ring-1 ring-ivory-300 hover:ring-gold-500">
                      + {tx(ex)}
                    </button>
                  ))}
                </div>
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) runAnalyze();
                  }}
                  rows={3}
                  placeholder={ko ? "예: 아내와 조용한 호수 카페에 가는 게 제일 좋아. 사람 많은 곳은 싫어." : "e.g. I love quiet lake cafés with my wife. I hate crowds."}
                  className="w-full resize-none rounded-2xl border border-ivory-300 bg-white px-3 py-2.5 outline-none focus:border-gold-500"
                />
                <div className="flex items-center gap-2">
                  {stage === "applied" && (
                    <button onClick={() => setAsked((n) => n + 1)} className="text-xs text-ink-600 underline underline-offset-2">
                      {ko ? "다른 질문" : "Another question"}
                    </button>
                  )}
                  <button onClick={runAnalyze} disabled={!text.trim() || analyzing} className="ml-auto rounded-full bg-forest-800 px-5 py-2 font-semibold text-ivory-50 hover:bg-forest-700 disabled:cursor-not-allowed disabled:bg-ivory-300 disabled:text-ink-400">
                    {analyzing ? (ko ? "AI 해석 중…" : "Analyzing…") : ko ? "분석하기" : "Analyze"}
                  </button>
                </div>
              </>
            )}

            {stage === "review" && insight && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white p-3 text-ink-600 ring-1 ring-ivory-200">
                  <span className="text-[11px] text-ink-400">{ko ? "입력하신 내용" : "You wrote"}</span>
                  <p className="text-ink-900">“{text}”</p>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
                  <span className={`rounded-full px-1.5 font-bold ${mode === "ai" ? "bg-gold-300/40 text-gold-600" : "bg-ivory-200 text-ink-600"}`}>{mode === "ai" ? (ko ? "AI 해석" : "AI") : ko ? "규칙 기반" : "Rules"}</span>
                  {aiNote}
                </p>
                {insight.findings.length > 0 ? (
                  <>
                    <p className="font-semibold text-forest-900">{ko ? "이렇게 이해했어요. 맞는 것만 선택해 주세요." : "Here's what I understood. Keep what's right."}</p>
                    <ul className="space-y-2">
                      {insight.findings.map((f) => (
                        <li key={f.id}>
                          <label className={`flex cursor-pointer gap-3 rounded-2xl p-3 ring-1 transition ${selected.has(f.id) ? "bg-white ring-gold-500" : "bg-ivory-100 ring-ivory-200 opacity-60"}`}>
                            <input type="checkbox" checked={selected.has(f.id)} onChange={() => toggle(f.id)} className="mt-1 accent-forest-700" />
                            <span>
                              <span className="flex items-center gap-1.5">
                                <span className={`rounded-full px-1.5 text-[10px] font-bold ${f.positive ? "bg-forest-100 text-forest-800" : "bg-red-50 text-red-800"}`}>
                                  {f.positive ? (ko ? "좋아함" : "Like") : ko ? "피함" : "Avoid"}
                                  {f.strong && " ★"}
                                </span>
                                <strong className="text-forest-900">{tx(f.label)}</strong>
                                <span className="text-[11px] text-ink-400">“{f.matched}”</span>
                              </span>
                              <span className="mt-0.5 block text-xs text-ink-600">→ {tx(f.explain)}</span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="rounded-2xl bg-amber-50 p-3 text-amber-900 ring-1 ring-amber-200">
                    {ko ? "아직 이해할 수 있는 취향 표현을 찾지 못했어요. 장소·음식·풍경·분위기·지역을 넣어 다시 적어 주세요." : "I couldn't find a preference yet. Try mentioning places, food, scenery, mood or regions."}
                  </p>
                )}
                {insight.unmatched.length > 0 && insight.findings.length > 0 && (
                  <p className="text-[11px] text-ink-400">
                    {ko ? "이해하지 못한 부분: " : "Not understood: "}
                    {insight.unmatched.map((u) => `“${u}”`).join(", ")}
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  <button onClick={() => setStage("ask")} className="rounded-full px-4 py-2 text-ink-600 ring-1 ring-ivory-300">
                    {ko ? "다시 쓰기" : "Edit"}
                  </button>
                  <button onClick={apply} disabled={selected.size === 0} className="ml-auto rounded-full bg-gold-500 px-5 py-2 font-semibold text-forest-950 hover:bg-gold-400 disabled:cursor-not-allowed disabled:bg-ivory-300 disabled:text-ink-400">
                    {ko ? `선택한 ${selected.size}개 반영` : `Apply ${selected.size}`}
                  </button>
                </div>
              </div>
            )}
          </div>

          <footer className="border-t border-ivory-200 bg-white px-5 py-2.5 text-[10px] leading-relaxed text-ink-400">
            {useAi ? (ko ? "AI(Claude) 해석 + 규칙 보완 · " : "AI (Claude) + rules · ") : aiEnabled ? (ko ? "규칙 기반 (로그인하면 AI 해석) · " : "Rules (log in for AI) · ") : ko ? "키워드·문맥 규칙 기반 분석 · " : "Rule-based analysis · "}
            {user
              ? ko ? `내 계정에 저장${syncState === "saving" ? " 중…" : syncState === "error" ? " 실패 — 다시 시도해 주세요" : "됨"} · ` : `saved to account${syncState === "error" ? " (failed)" : ""} · `
              : ko ? "이 브라우저에만 저장 (로그인하면 계정에 보관) · " : "browser only (log in to keep it) · "}
            <Link href="/my-style" onClick={() => setOpen(false)} className="text-forest-700 underline">
              {ko ? "분석 결과 전체 보기" : "See full profile"}
            </Link>
          </footer>
        </section>
      )}
    </>
  );
}
