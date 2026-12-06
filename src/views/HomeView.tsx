"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PlaceGrid } from "@/components/PlaceCard";
import { SectionTitle } from "@/components/ui";
import { CATEGORIES } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";
import { countByCategory, filterPlaces, rankPlaces } from "@/lib/repository";
import { understanding } from "@/lib/taste";

export default function HomeView() {
  const { locale, score, derived, entries, setCoachOpen, hydrated } = usePrefs();
  const ko = locale === "ko";
  const router = useRouter();
  const [q, setQ] = useState("");
  const counts = countByCategory();
  const top = useMemo(() => rankPlaces(filterPlaces({}), score).slice(0, 8), [score]);
  const level = understanding(derived);

  const tiles = [
    ...CATEGORIES.map((c) => ({ code: c.code, label: c.label[locale], tagline: c.tagline[locale], icon: c.icon, href: `/explore/${c.key}`, gradient: c.gradient, count: counts[c.key] as number | null })),
    { code: "AI ROUTE", label: ko ? "추천 코스" : "AI Route", tagline: ko ? "취향으로 설계하는 하루" : "A day designed around you", icon: "🧭", href: "/route", gradient: "from-[#1f3d2b] via-[#2a5239] to-[#b8964e]", count: null },
  ];

  const steps = [
    ["INPUT", ko ? "나의 취향 입력" : "Tell your taste"],
    ["SEARCH", ko ? "전국의 명소 발굴" : "Discover places"],
    ["MATCH", ko ? "취향 분석 및 추천" : "Match to taste"],
    ["ROUTE", ko ? "최적의 코스 설계" : "Design the route"],
    ["SHARE", ko ? "여행 정보 공유" : "Share the plan"],
    ["FEEDBACK", ko ? "방문 평가 및 학습" : "Review & learn"],
  ];

  function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <>
      {/* HERO — 사용 권한 확인된 사진 확보 전까지 일러스트 배경 */}
      <section className="relative overflow-hidden bg-forest-900 text-ivory-50">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 640" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#163322" />
              <stop offset=".55" stopColor="#2a5239" />
              <stop offset="1" stopColor="#c9aa66" />
            </linearGradient>
          </defs>
          <rect width="1440" height="640" fill="url(#sky)" />
          <circle cx="1080" cy="380" r="70" fill="#f1dca6" opacity=".55" />
          <path d="M0 470 L180 300 L330 420 L520 240 L720 410 L900 290 L1100 430 L1280 320 L1440 400 L1440 640 L0 640Z" fill="#1f3d2b" opacity=".75" />
          <path d="M0 540 L220 420 L420 520 L640 400 L860 520 L1080 430 L1300 520 L1440 470 L1440 640 L0 640Z" fill="#0f2318" opacity=".85" />
          <path d="M0 600 C 300 570, 600 620, 900 590 S 1300 600, 1440 585 L1440 640 L0 640Z" fill="#c9aa66" opacity=".35" />
        </svg>
        <div className="container-page relative py-20 md:py-28">
          <p className="font-serif text-lg italic text-gold-300 md:text-xl">Discover Korea, Enjoy Life.</p>
          <h1 className="mt-3 font-serif text-4xl font-bold leading-tight md:text-6xl">
            {ko ? (<>나의 취향으로<br />발견하는 대한민국</>) : (<>Discover Korea<br />through your own taste</>)}
          </h1>
          <p className="mt-5 text-ivory-200 md:text-lg">{ko ? "어디에서 어떤 하루를 보내고 싶으신가요?" : "Where, and what kind of day, would you like?"}</p>

          <form onSubmit={search} className="mt-8 flex max-w-xl overflow-hidden rounded-full bg-ivory-50 shadow-2xl ring-1 ring-gold-400/50">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={ko ? "지역, 음식, 장소 검색 (예: 아산 온천)" : "Search places (e.g. Asan hot spring)"}
              aria-label={ko ? "통합검색" : "Search"}
              className="min-w-0 flex-1 bg-transparent px-5 py-3.5 text-ink-900 outline-none placeholder:text-ink-400"
            />
            <button className="bg-gold-500 px-6 font-semibold text-forest-950 hover:bg-gold-400">{ko ? "검색" : "Search"}</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {(ko ? ["어죽", "온천", "일몰", "외국인", "태안"] : ["eojuk", "hot spring", "sunset", "foreign", "Taean"]).map((k) => (
              <Link key={k} href={`/search?q=${encodeURIComponent(k)}`} className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20 hover:bg-white/20">#{k}</Link>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORY TILES */}
      <section className="container-page relative z-10 -mt-10">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {tiles.map((t) => (
            <Link key={t.code} href={t.href} className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${t.gradient} p-4 text-white shadow-lg transition hover:-translate-y-1`}>
              <div className="text-3xl">{t.icon}</div>
              <div className="mt-6 text-[11px] font-bold tracking-[0.2em] text-white/80">{t.code}</div>
              <div className="font-serif text-xl">{t.label}</div>
              <div className="mt-1 line-clamp-1 text-xs text-white/80">{t.tagline}</div>
              {t.count !== null && <div className="absolute right-3 top-3 rounded-full bg-black/25 px-2 text-[11px]">{t.count}</div>}
            </Link>
          ))}
        </div>
      </section>

      {/* 맞춤형 안내 */}
      <section className="container-page mt-16">
        <div className="flex flex-col gap-5 rounded-3xl bg-gradient-to-br from-forest-800 to-forest-950 p-6 text-ivory-50 md:flex-row md:items-center md:p-8">
          <div className="flex-1">
            <div className="text-xs font-semibold tracking-[0.25em] text-gold-300">✦ {ko ? "맞춤형" : "FOR ME"}</div>
            <h2 className="mt-1 font-serif text-2xl md:text-3xl">
              {hydrated && entries.length > 0
                ? ko ? `K-ROUTE가 나를 ${level}% 이해했어요` : `K-ROUTE understands you ${level}%`
                : ko ? "떠오르는 생각을 말하면, 추천이 나에게 맞춰집니다" : "Tell us what comes to mind — recommendations adapt"}
            </h2>
            <p className="mt-2 text-sm text-ivory-200">
              {ko
                ? "화면 오른쪽 아래 ‘맞춤형’ 버튼은 어느 페이지에서나 따라다닙니다. 좋아하는 것과 싫은 것을 자유롭게 적으면 취향을 분석하고, 확인한 내용만 반영해 모든 추천 순위를 다시 계산합니다."
                : "The 'For Me' button follows you on every page. Write likes and dislikes freely; confirmed insights re-rank every recommendation."}
            </p>
          </div>
          <button onClick={() => setCoachOpen(true)} className="shrink-0 rounded-full bg-gold-500 px-6 py-3 font-semibold text-forest-950 hover:bg-gold-400">
            {hydrated && entries.length > 0 ? (ko ? "취향 더 알려주기" : "Tell me more") : ko ? "맞춤형 시작하기" : "Start"}
          </button>
        </div>
      </section>

      {/* TWO MODES */}
      <section className="container-page mt-8 grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200">
          <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">EXPLORE</div>
          <h2 className="mt-1 font-serif text-2xl text-forest-900">{ko ? "개별 탐색" : "Explore one by one"}</h2>
          <p className="mt-2 text-sm text-ink-600">{ko ? "먹거리·쉴거리·즐길거리·볼거리·머물거리를 지역과 세부 유형별로 찾고, 맞춤 적합도 순으로 비교합니다." : "Browse by category, region and type, sorted by your match."}</p>
          <Link href="/explore/eat" className="mt-4 inline-block rounded-full bg-forest-800 px-5 py-2 text-sm text-ivory-50 hover:bg-forest-700">{ko ? "탐색 시작" : "Start exploring"}</Link>
        </div>
        <div className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200">
          <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">AI ROUTE</div>
          <h2 className="mt-1 font-serif text-2xl text-forest-900">{ko ? "추천 코스" : "Recommended routes"}</h2>
          <p className="mt-2 text-sm text-ink-600">{ko ? "동행자·지역·시간·목적을 입력하면 이동 동선까지 고려한 하루를 설계합니다." : "Enter companions, region, time and purpose to get a full day plan."}</p>
          <Link href="/route" className="mt-4 inline-block rounded-full bg-forest-800 px-5 py-2 text-sm text-ivory-50 hover:bg-forest-700">{ko ? "코스 만들기" : "Build a route"}</Link>
          <span className="ml-3 text-xs text-gold-600">{ko ? "4차 개발 예정" : "Phase 4"}</span>
        </div>
      </section>

      {/* TOP MATCHES */}
      <section className="container-page mt-16">
        <SectionTitle
          code="MY MATCH"
          title={ko ? "나의 취향에 가까운 곳" : "Closest to your taste"}
          sub={
            hydrated && entries.length > 0
              ? ko ? "‘맞춤형’에서 반영한 취향까지 포함해 계산한 순위입니다. ▲▼는 맞춤 보정값입니다." : "Includes your 'For Me' insights. ▲▼ shows the personal adjustment."
              : ko ? "기본 취향 프로필로 계산한 순위입니다. ‘예시 데이터’ 표시는 가상의 장소입니다." : "Ranked by your default profile. 'Sample data' entries are fictional."
          }
        />
        <PlaceGrid places={top} />
      </section>

      {/* FLOW */}
      <section className="container-page mt-20">
        <SectionTitle code="HOW IT GROWS" title={ko ? "사용할수록 나의 취향에 가까워지는 K-ROUTE" : "K-ROUTE learns as you use it"} />
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {steps.map(([code, label], i) => (
            <li key={code} className="rounded-2xl bg-ivory-50 p-4 ring-1 ring-ivory-200">
              <div className="font-serif text-2xl text-gold-500">{String(i + 1).padStart(2, "0")}</div>
              <div className="mt-1 text-[11px] font-bold tracking-[0.2em] text-forest-700">{code}</div>
              <div className="text-sm">{label}</div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
