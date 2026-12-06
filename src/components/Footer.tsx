"use client";

import Link from "next/link";
import { usePrefs } from "@/lib/prefs";

export default function Footer() {
  const { locale } = usePrefs();
  const ko = locale === "ko";
  return (
    <footer className="mt-20 bg-forest-950 text-ivory-300">
      <div className="container-page py-10 grid gap-8 md:grid-cols-3 text-sm">
        <div>
          <div className="font-serif text-2xl text-ivory-50">
            K<span className="text-gold-400">-</span>ROUTE
          </div>
          <p className="mt-2 text-gold-300 font-serif italic">Discover Korea, Enjoy Life.</p>
          <p className="mt-1">{ko ? "나의 취향으로 발견하는 대한민국" : "Discover Korea through your own taste"}</p>
        </div>
        <div className="space-y-1">
          <p className="font-semibold text-ivory-100">{ko ? "데이터 표시 원칙" : "Data principles"}</p>
          <p>{ko ? "‘예시 데이터’는 화면 구성을 위한 가상의 정보이며 실존 장소가 아닙니다." : "'Sample data' is fictional and for layout only."}</p>
          <p>{ko ? "‘세부정보 미검증’ 장소는 영업시간·요금을 방문 전 반드시 확인하세요." : "For 'unverified' places, confirm hours and fees before visiting."}</p>
          <p>{ko ? "취향 적합도는 방문객 평점과 별개의 개인화 지표입니다." : "Taste match is a personal score, separate from visitor ratings."}</p>
          <p>{ko ? "취향·후기·저장 장소는 본인만 볼 수 있습니다 (비로그인 시 이 브라우저에만 저장)." : "Your taste, reviews and saved places are private (browser-only when logged out)."}</p>
        </div>
        <div className="space-y-1 md:text-right">
          <Link href="/about" className="block hover:text-gold-300">{ko ? "개발 현황 · 로드맵" : "Build status · Roadmap"}</Link>
          <Link href="/my-style" className="block hover:text-gold-300">{ko ? "취향 적합도 산출 기준" : "How taste match works"}</Link>
          <p className="pt-3 text-xs text-ink-400">© {new Date().getFullYear()} K-ROUTE</p>
        </div>
      </div>
    </footer>
  );
}
