"use client";

import { usePrefs } from "@/lib/prefs";

type Row = { phase: number; ko: string; en: string; state: "done" | "partial" | "planned"; note?: { ko: string; en: string } };

const ROWS: Row[] = [
  { phase: 1, ko: "메인 화면 · 메뉴바 · 메가메뉴 · 모바일 메뉴", en: "Home, nav bar, mega menu, mobile menu", state: "done" },
  { phase: 1, ko: "반응형 디자인 (PC·태블릿·스마트폰)", en: "Responsive layout", state: "done" },
  { phase: 1, ko: "한국어 / 영어 전환", en: "Korean / English toggle", state: "done" },
  { phase: 1, ko: "카테고리별 탐색 · 지역/세부유형 필터 · 정렬", en: "Category browse, region/type filters, sort", state: "done" },
  { phase: 1, ko: "통합검색 (등록 장소 대상)", en: "Search (registered places)", state: "done" },
  { phase: 1, ko: "장소 상세 · 지도 검색 링크(네이버·카카오·구글)", en: "Place detail, map search links", state: "done" },
  { phase: 1, ko: "취향 적합도 계산 · 산출 근거 표시", en: "Taste match score with breakdown", state: "done", note: { ko: "속성값은 초기 추정치", en: "Attributes are initial estimates" } },
  { phase: 1, ko: "링크 복사 / 모바일 공유", en: "Copy link / native share", state: "done" },
  { phase: 1, ko: "맞춤형 버튼(모든 화면 고정) · 반복 입력 취향 분석 · 확인 후 반영 · 추천 실시간 재계산", en: "Floating For Me coach: repeated input, analysis, confirm, live re-ranking", state: "done", note: { ko: "규칙 기반 분석 · 브라우저 저장. AI 해석·계정 동기화는 3차", en: "Rule-based, browser storage. AI & sync in phase 3" } },
  { phase: 1, ko: "MY STYLE: 학습된 취향 · 조정된 가중치 · 입력 기록 삭제/초기화", en: "MY STYLE: learned taste, adjusted weights, history", state: "done" },

  { phase: 1, ko: "장소 사진", en: "Place photos", state: "partial", note: { ko: "사용권 확인 이미지 확보 전 일러스트 대체", en: "Illustrations until licensed photos" } },
  { phase: 2, ko: "PostgreSQL 데이터베이스 (장소·카테고리·사진·사용자)", en: "PostgreSQL database", state: "done" },
  { phase: 2, ko: "이메일 회원가입·로그인 (암호화 저장, 시도 제한)", en: "Email sign-up / login", state: "done" },
  { phase: 2, ko: "카카오·네이버·구글 소셜 로그인", en: "Kakao, Naver, Google login", state: "partial", note: { ko: "코드 완료 · 각 서비스 API 키 설정 시 활성화", en: "Code ready · enabled once API keys are set" } },
  { phase: 2, ko: "MY PICK: 기본 폴더 6종 + 사용자 폴더, 장소 저장·이동·삭제", en: "MY PICK folders and saving", state: "done" },
  { phase: 2, ko: "맞춤 취향 계정 저장 · 기기 간 동기화 (로그인 시 브라우저 기록 이전)", en: "Taste synced to account", state: "done" },
  { phase: 2, ko: "관리자: 장소 등록·수정·삭제, 사진(사용 권한 필수), 세부 카테고리, 사용자 권한", en: "Admin: places, photos, categories, users", state: "done" },
  { phase: 2, ko: "관리자: 콘텐츠 백업 내려받기 · 복구", en: "Admin: backup & restore", state: "done" },
  { phase: 2, ko: "서버 호스팅 운영 배포", en: "Server hosting deployment", state: "partial", note: { ko: "배포 준비 완료 · Vercel·DB 계정 연결 필요", en: "Ready · needs Vercel & DB accounts" } },
  { phase: 3, ko: "웹 검색 · TourAPI · 지도 API 연동, 신규 장소 발굴", en: "Web search, TourAPI, map API, discovery", state: "planned" },
  { phase: 3, ko: "자연어 취향 입력 · 방문 평가 기반 학습", en: "Natural-language taste, review learning", state: "planned" },
  { phase: 4, ko: "AI 추천 코스 · 동선 계산 · 장소 교체/순서 수정", en: "AI routes, travel time, swap/reorder", state: "planned" },
  { phase: 5, ko: "카카오톡 공유 · 영문 일정표 · PDF/이미지 출력 · 공유 링크 만료", en: "Kakao share, English itinerary, PDF/image, link expiry", state: "planned" },
];

export default function AboutPage() {
  const { locale } = usePrefs();
  const ko = locale === "ko";
  const badge = {
    done: { ko: "구현 완료", en: "Done", cls: "bg-forest-100 text-forest-800" },
    partial: { ko: "부분 구현", en: "Partial", cls: "bg-amber-100 text-amber-900" },
    planned: { ko: "개발 예정", en: "Planned", cls: "bg-ivory-200 text-ink-600" },
  };
  return (
    <div className="container-page py-10">
      <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">BUILD STATUS</div>
      <h1 className="font-serif text-3xl md:text-4xl text-forest-900">{ko ? "개발 현황 · 로드맵" : "Build status · Roadmap"}</h1>
      <p className="mt-2 text-sm text-ink-600">{ko ? "실제로 동작하는 기능과 추가 개발·설정이 필요한 기능을 구분해 표시합니다." : "What works today vs. what still needs building or configuration."}</p>
      <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-ivory-200">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-ivory-50 text-left text-xs text-ink-600">
            <tr><th className="p-3">{ko ? "차수" : "Phase"}</th><th className="p-3">{ko ? "기능" : "Feature"}</th><th className="p-3">{ko ? "상태" : "Status"}</th></tr>
          </thead>
          <tbody className="divide-y divide-ivory-200">
            {ROWS.map((r) => (
              <tr key={r.ko}>
                <td className="p-3 font-serif text-gold-600">{r.phase}{ko ? "차" : ""}</td>
                <td className="p-3">{r[locale]}{r.note && <span className="block text-xs text-ink-400">{r.note[locale]}</span>}</td>
                <td className="p-3"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${badge[r.state].cls}`}>{badge[r.state][locale]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
