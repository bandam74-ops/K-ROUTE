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
  { phase: 1, ko: "맞춤형 버튼(모든 화면 고정) · 반복 입력 취향 분석 · 확인 후 반영 · 추천 실시간 재계산", en: "Floating For Me coach: repeated input, analysis, confirm, live re-ranking", state: "done", note: { ko: "규칙 기반 분석 (3차: 로그인 시 AI 해석 추가)", en: "Rule-based (phase 3 adds AI when logged in)" } },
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
  { phase: 3, ko: "관리자 장소 발굴: TourAPI·카카오·네이버 검색 → 후보 → 중복 확인 → 승인 시 ‘미확인’ 장소 등록(출처 자동 기록)", en: "Admin discovery: TourAPI/Kakao/Naver → candidates → duplicate check → approve as unverified", state: "partial", note: { ko: "코드 완료 · 각 API 키 설정 시 활성화 (실제 API 호출은 키 설정 후 확인 필요)", en: "Code ready · enabled with API keys (live calls untested until keys are set)" } },
  { phase: 3, ko: "공공누리 사진 가져오기 (TourAPI 제1·3유형만, 출처 자동 표기)", en: "Import KOGL Type 1/3 photos from TourAPI", state: "partial", note: { ko: "TourAPI 키 필요", en: "Needs TourAPI key" } },
  { phase: 3, ko: "AI 최신 정보 확인 (Claude 웹 검색 · 실제 검색 결과 출처만 · 관리자가 항목별 반영)", en: "AI fact check (Claude web search, sourced only, admin applies)", state: "partial", note: { ko: "ANTHROPIC_API_KEY 필요 · 유료", en: "Needs ANTHROPIC_API_KEY · paid" } },
  { phase: 3, ko: "좌표 찾기 (외부 검색 결과에서 관리자 선택)", en: "Coordinate lookup (admin picks)", state: "partial", note: { ko: "카카오·TourAPI·네이버 중 1개 키 필요", en: "Needs one search key" } },
  { phase: 3, ko: "카카오 지도 (장소 상세 · 탐색 화면 지도 보기)", en: "Kakao Map (detail & explore)", state: "partial", note: { ko: "KAKAO_JS_KEY + 도메인 등록 필요 · 좌표 확인된 장소만 표시", en: "Needs KAKAO_JS_KEY + domain · confirmed coords only" } },
  { phase: 3, ko: "내 위치에서 가까운 순 정렬 (직선거리)", en: "Sort by distance from me", state: "done", note: { ko: "위치는 브라우저에서만 사용 · 좌표 확인된 장소 대상", en: "Location stays in browser" } },
  { phase: 3, ko: "맞춤형 AI 취향 해석 (Claude · 취향 사전 항목만 · 원문 대조 · 실패 시 규칙 분석)", en: "AI taste interpretation (dictionary-bound, quote-checked, rule fallback)", state: "partial", note: { ko: "로그인 + ANTHROPIC_API_KEY 필요 · 1인 1일 30회", en: "Login + key · 30/day" } },
  { phase: 3, ko: "MY REVIEW 방문 후기 (본인만) · 후기 기반 취향 학습 제안 → 선택 반영", en: "MY REVIEW (private) with learning suggestions", state: "done" },
  { phase: 3, ko: "MY STYLE 가중치 직접 조정", en: "Manual weight adjustment", state: "done" },
  { phase: 3, ko: "외부 방문객 평점 (구글·네이버 등)", en: "External visitor ratings", state: "planned", note: { ko: "약관상 저장·재표시 제한·유료 → 허용된 출처 확보 시", en: "Restricted/paid — only with a permitted source" } },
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
