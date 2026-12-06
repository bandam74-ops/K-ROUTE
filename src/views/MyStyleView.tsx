"use client";

import Link from "next/link";
import { useState } from "react";
import WeightEditor from "@/components/WeightEditor";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";
import { DEFAULT_PROFILE } from "@/lib/profile";
import { understanding } from "@/lib/taste";
import type { CategoryKey } from "@/lib/types";

export default function MyStyleView() {
  const { locale, tx, derived, profile, entries, removeEntry, resetTaste, setCoachOpen, hydrated, subText, user } = usePrefs();
  const ko = locale === "ko";
  const level = understanding(derived);
  const [editing, setEditing] = useState<CategoryKey | null>(null);

  const subs = Object.entries(derived.sub).filter(([, v]) => v !== 0).sort((a, b) => b[1] - a[1]);
  const regions = Object.entries(derived.region).filter(([, v]) => v !== 0).sort((a, b) => b[1] - a[1]);
  const keywords = Object.entries(derived.keyword).filter(([, v]) => v !== 0).sort((a, b) => b[1] - a[1]);
  const chip = (label: string, v: number) => (
    <span key={label} className={`rounded-full px-2.5 py-1 text-xs ring-1 ${v > 0 ? "bg-forest-100 text-forest-800 ring-forest-600/30" : "bg-red-50 text-red-800 ring-red-200"}`}>
      {v > 0 ? "♥" : "✕"} {label} <span className="opacity-60">{v > 0 ? "+" : ""}{v}</span>
    </span>
  );

  return (
    <div className="container-page space-y-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">MY STYLE</div>
          <h1 className="font-serif text-3xl text-forest-900 md:text-4xl">{ko ? "나의 취향 프로필" : "My taste profile"}</h1>
          <p className="mt-2 text-sm text-ink-600">
            {ko ? "기본 취향 + ‘맞춤형’에서 확인·반영한 내용으로 모든 장소의 맞춤 적합도를 계산합니다." : "Your default taste plus confirmed 'For Me' insights drive every match score."}
          </p>
        </div>
        <button onClick={() => setCoachOpen(true)} className="rounded-full bg-forest-800 px-5 py-2.5 text-sm font-semibold text-ivory-50 hover:bg-forest-700">✦ {ko ? "맞춤형으로 취향 입력" : "Add with 'For Me'"}</button>
      </div>

      {/* 학습된 취향 요약 */}
      <section className="rounded-3xl bg-forest-800 p-6 text-ivory-50 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs tracking-[0.25em] text-gold-300">{ko ? "K-ROUTE가 이해한 나" : "WHAT K-ROUTE KNOWS"}</div>
            <p className="mt-1 font-serif text-2xl">{hydrated && entries.length > 0 ? (ko ? `이해도 ${level}% · 반영된 취향 ${derived.findingCount}개` : `${level}% understood · ${derived.findingCount} insights`) : ko ? "아직 입력된 맞춤 취향이 없습니다" : "No personal insights yet"}</p>
          </div>
          <div className="h-2 w-full max-w-xs rounded-full bg-forest-950">
            <div className="h-2 rounded-full bg-gold-400" style={{ width: `${level}%` }} />
          </div>
        </div>
        {(subs.length > 0 || regions.length > 0 || keywords.length > 0) && (
          <div className="mt-5 space-y-3 rounded-2xl bg-ivory-50 p-4 text-ink-900">
            {subs.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-ink-600">{ko ? "선호 · 비선호 유형" : "Types"}</p>
                <div className="flex flex-wrap gap-1.5">
                  {subs.map(([k, v]) => {
                    const [c, s] = k.split(":");
                    const cat = getCategory(c)!;
                    return chip(`${cat.label[locale]} · ${tx(subText(cat.key, s)) || s}`, v);
                  })}
                </div>
              </div>
            )}
            {regions.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-ink-600">{ko ? "지역" : "Regions"}</p>
                <div className="flex flex-wrap gap-1.5">{regions.map(([k, v]) => chip(k.replace("/", " "), v))}</div>
              </div>
            )}
            {keywords.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-ink-600">{ko ? "키워드" : "Keywords"}</p>
                <div className="flex flex-wrap gap-1.5">{keywords.map(([k, v]) => chip(k, v))}</div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 가중치: 기본 → 현재 */}
      <div className="grid gap-5 md:grid-cols-2">
        {CATEGORIES.map((c) => {
          const base = DEFAULT_PROFILE[c.key as CategoryKey];
          const now = profile[c.key as CategoryKey];
          return (
            <section key={c.key} className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl text-forest-900">{c.icon} {c.label[locale]} <span className="text-xs tracking-[0.2em] text-gold-600">{c.code}</span></h2>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${base.confirmed ? "bg-forest-100 text-forest-800" : "bg-amber-100 text-amber-900"}`}>
                  {base.confirmed ? (ko ? "초기값: 사용자 확인" : "Base: confirmed") : ko ? "초기값: 제안 · 확인 필요" : "Base: proposed"}
                </span>
              </div>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-600">
                {base.statements.map((s) => <li key={s.ko}>{s[locale]}</li>)}
              </ul>
              {editing === c.key ? (
                <WeightEditor category={c.key as CategoryKey} onClose={() => setEditing(null)} />
              ) : (
                <button onClick={() => setEditing(c.key as CategoryKey)} className="mt-3 text-xs text-forest-700 underline underline-offset-2">
                  ⚖ {ko ? "가중치 직접 조정" : "Adjust weights"}
                </button>
              )}
              <div className="mt-4 space-y-2">
                {now.criteria.map((cr, i) => {
                  const b = base.criteria[i].weight;
                  const diff = cr.weight - b;
                  return (
                    <div key={cr.key}>
                      <div className="flex justify-between text-xs">
                        <span>{cr.label[locale]}</span>
                        <span>
                          <strong>{cr.weight}%</strong>
                          {diff !== 0 && <span className={`ml-1 ${diff > 0 ? "text-forest-700" : "text-red-700"}`}>({diff > 0 ? "+" : ""}{diff} · {ko ? "기본" : "base"} {b}%)</span>}
                        </span>
                      </div>
                      <div className="relative mt-1 h-2 rounded-full bg-ivory-200">
                        <div className="h-2 rounded-full bg-forest-700 transition-all" style={{ width: `${cr.weight}%` }} />
                        <div className="absolute top-[-2px] h-3 w-0.5 bg-gold-500" style={{ left: `${b}%` }} title={ko ? "기본값" : "base"} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* 입력 기록 */}
      <section className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-forest-900">{ko ? "맞춤형 입력 기록" : "Input history"} <span className="text-sm font-normal text-ink-400">· {entries.length}</span></h2>
          {entries.length > 0 && (
            <button
              onClick={() => {
                if (confirm(ko ? "모든 맞춤 취향을 지우고 기본 프로필로 돌아갈까요?" : "Clear all personal insights?")) resetTaste();
              }}
              className="text-xs text-red-700 underline"
            >
              {ko ? "전체 초기화" : "Reset all"}
            </button>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="mt-3 text-sm text-ink-600">{ko ? "오른쪽 아래 ‘맞춤형’ 버튼을 눌러 떠오르는 취향을 입력해 보세요." : "Press the 'For Me' button to start."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-ivory-200">
            {[...entries].reverse().map((e) => (
              <li key={e.id} className="flex gap-3 py-3 text-sm">
                <div className="flex-1">
                  <p className="text-ink-900">“{e.text}”</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {e.findings.map((f) => (
                      <span key={f.id} className={`rounded-full px-2 py-0.5 text-[11px] ${f.positive ? "bg-forest-100 text-forest-800" : "bg-red-50 text-red-800"}`}>
                        {f.positive ? "♥" : "✕"} {tx(f.label)}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-ink-400">{new Date(e.at).toLocaleString(ko ? "ko-KR" : "en-US")}</p>
                </div>
                <button onClick={() => removeEntry(e.id)} className="h-fit text-xs text-ink-400 hover:text-red-700" aria-label={ko ? "이 기록 삭제" : "Delete"}>
                  {ko ? "삭제" : "Delete"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-ivory-50 p-6 text-sm text-ink-600 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">{ko ? "분석·계산 방식" : "How it works"}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>{ko ? "입력 문장을 절 단위로 나눠 취향 개념(음식·풍경·분위기·지역·동행 등 50여 개)과 부정·강조 표현을 찾습니다." : "Sentences are split into clauses; ~50 taste concepts plus negation/emphasis are detected."}</li>
          <li>{ko ? "분석 결과는 바로 저장되지 않고, 사용자가 확인·선택한 항목만 반영됩니다." : "Nothing is saved until you confirm it."}</li>
          <li>{ko ? "맞춤 적합도 = 조정된 가중치로 계산한 기본 적합도 + 선호 유형·지역·키워드 보정(최대 ±25)." : "Match = base score with adjusted weights + type/region/keyword adjustment (±25 max)."}</li>
          <li>{ko ? "기록을 삭제하면 남은 기록으로 취향을 다시 계산합니다." : "Deleting an entry recomputes from the rest."}</li>
          <li>
            {user
              ? ko ? "로그인 상태: 기록이 내 계정에 저장되어 어느 기기에서나 같은 추천을 받습니다. 다른 사람은 볼 수 없습니다." : "Logged in: saved to your account, private, available on any device."
              : ko ? "비로그인 상태: 이 브라우저에만 저장됩니다. 로그인하면 지금까지의 기록이 계정으로 옮겨집니다." : "Not logged in: stored in this browser only. Logging in moves it to your account."}
          </li>
          <li>{ko ? "AI 해석(로그인 + 서버 설정 시): Claude가 문장을 읽고 K-ROUTE 취향 사전의 항목만 고릅니다. 원문에 없는 해석은 버리고, 가중치 효과는 항상 사전이 정합니다." : "AI interpretation (when logged in and configured) picks only from the K-ROUTE taste dictionary; unsupported interpretations are dropped."}</li>
          <li>{ko ? "방문 후기(MY REVIEW)를 남기면 학습 제안이 나오고, 고른 항목만 ‘[방문 후기]’ 기록으로 반영됩니다. ‘가중치 직접 조정’도 기록 1건으로 저장되어 삭제하면 되돌아갑니다." : "Reviews suggest adjustments you can accept; manual weight changes are saved as one deletable entry."}</li>
        </ul>
        <Link href="/about" className="mt-3 inline-block text-forest-700 underline underline-offset-4">{ko ? "전체 개발 현황" : "Build status"}</Link>
      </section>
    </div>
  );
}
