# K-ROUTE 설계 문서

> Discover Korea, Enjoy Life. — 나의 취향으로 발견하는 대한민국
> 문서 기준일: 2026-12-06 · 현재 단계: **3차 개발 완료** (장소 발굴·AI 정보 확인·카카오 지도·AI 취향 해석·방문 후기 학습 — 외부 API 키 설정 시 활성화)
> 운영 배포: Vercel + Neon 연결 대기 — [DEPLOY.md](DEPLOY.md) · 1차 정적 데모: https://bandam74-ops.github.io/K-ROUTE/

---

## 1. 기술 구성

| 영역 | 선택 | 이유 |
|---|---|---|
| 프레임워크 | **Next.js 15 (App Router) + React 19 + TypeScript** | 서버 렌더링(SEO·공유 미리보기), API 키를 서버에서만 다루는 서버 컴포넌트/Route Handler, 단일 코드베이스로 PC·모바일 대응 |
| 스타일 | Tailwind CSS 4 (딥그린·아이보리·골드 디자인 토큰) | 반응형·일관된 디자인 시스템 |
| DB | **PostgreSQL** — 운영: Neon/Supabase (`DATABASE_URL`), 로컬: 내장 PGlite (설치 불필요) | 같은 SQL로 로컬·운영 동일 동작. 4차 동선 계산 시 PostGIS 추가 검토 |
| DB 접근 | ORM 없이 매개변수화 SQL (`src/server/db.ts`), 버전 번호 기반 자동 마이그레이션 (`schema.ts`) | 의존성 최소화, SQL 주입 방지 |
| 인증 | 자체 구현 세션(HttpOnly 쿠키, 토큰 해시 저장) + 이메일/비밀번호(scrypt) + 카카오·네이버·구글 OAuth | 외부 인증 서비스 없이 동작, 소셜 로그인은 키 설정 시 활성화 |
| AI (3차~) | Claude API (서버 측 호출) | 자연어 취향 해석, 웹 검색 결과 요약·검증, 코스 설계 |
| 배포 | **Vercel** (GitHub 연동 자동 배포) — 설정 순서는 [DEPLOY.md](DEPLOY.md) | 2차부터 서버 필요 (GitHub Pages의 1차 정적 데모는 그대로 유지) |
| CI | GitHub Actions: 타입 검사 + 빌드 (`.github/workflows/ci.yml`) | |

**현재 1차 구조**

```
src/
  app/                    화면 (라우트)
    page.tsx              메인
    explore/[category]/   카테고리 탐색 (eat|rest|play|see|stay)
    place/[id]/           장소 상세
    search/               통합검색
    route/                AI ROUTE (4차 예정 — 입력 화면 미리보기)
    my-style/             학습된 취향 · 조정된 가중치 · 입력 기록
    my-pick/ login/       2차 예정 안내
    about/                개발 현황표
    admin/                관리자 (대시보드·장소·사진·세부 카테고리·사용자·백업)
    login/                이메일·소셜 로그인
    api/                  사진 제공, 백업 내려받기, OAuth 콜백
  server/                 서버 전용 코드 (DB·인증·OAuth·검증·백업·서버 액션)
  views/                  화면 본체 (클라이언트 컴포넌트)
  components/             Header(메가메뉴·모바일), TasteCoach(맞춤형 버튼·패널), PlaceCard, FilterBar, ShareButton, ui
  lib/
    types.ts              Place 등 도메인 타입 (DataStatus: sample | unverified | verified)
    categories.ts         6개 메인 메뉴 + 세부 카테고리 (한/영)
    regions.ts            17개 시·도 + 충남 시·군
    profile.ts            기본 취향 프로필 및 가중치
    match.ts              취향 적합도 계산 (기본)
    analyzer.ts           맞춤형 입력 문장 분석 (규칙 기반)
    taste.ts              입력 기록 → 취향 상태 → 조정 가중치·맞춤 보정 적합도
    prefs.tsx             언어·취향 상태 (브라우저 localStorage)
    repository.ts         장소 조회 인터페이스 (2차에 DB 구현으로 교체)
    mapLinks.ts           네이버·카카오·구글 지도 검색 링크
    data/places.ts        초기 데이터 (2차에 DB 시드로 이전)
```

데이터 흐름: 루트 레이아웃(서버)이 DB에서 장소·세부 카테고리·로그인 사용자·취향 기록을 읽어 `PrefsProvider`로 전달 → 각 화면은 브라우저에서 개인 맞춤 점수로 정렬. 데이터 변경은 모두 서버 액션(`src/server/actions/*`)으로 처리하며, 각 액션이 로그인·관리자 권한을 다시 확인합니다. 장소 수가 수천 곳 이상으로 늘면(3차 전국 확장) 목록 조회를 페이지 단위 서버 검색으로 전환합니다.

---

## 2. 사이트맵

```
K-ROUTE
├─ 메인 (/)
│   ├─ 히어로 + 통합검색 + 추천 해시태그
│   ├─ 6개 카테고리 타일 (EAT·REST·PLAY·SEE·STAY·AI ROUTE)
│   ├─ 개별 탐색 / 추천 코스 두 가지 이용 방식
│   ├─ 나의 취향에 가까운 곳 (적합도 상위)
│   └─ 발전 구조 (INPUT→SEARCH→MATCH→ROUTE→SHARE→FEEDBACK)
├─ EAT · REST · PLAY · SEE · STAY  (/explore/{category})
│   └─ ?sido=&sigungu=&sub=&sort=&real=   ← 공유 가능한 필터 URL
├─ 장소 상세 (/place/{id})
├─ AI ROUTE (/route?theme=)                       4차
│   └─ 결과 (/route/{routeId}) · 수정 · 대안 코스      4차
├─ 통합검색 (/search?q=)
├─ MY PICK (/my-pick) · 폴더 · 저장 장소로 코스 만들기  2차/4차
├─ MY STYLE (/my-style) · 가중치 수정 · 자연어 취향   2차/3차
├─ MY REVIEW (/my-review) 방문 평가                 3차
├─ 공유 일정 (/s/{token}) — 로그인 불필요, 만료 가능    5차
├─ 로그인 (/login)                                 2차
└─ 관리자 (/admin)                                  2차
    ├─ 장소 등록·수정·삭제 / 사진
    ├─ AI 검색 결과 검토·승인 큐                     3차
    ├─ 카테고리·추천 기준 관리
    ├─ 사용자·코스 관리
    └─ 백업·복구
```

## 3. 화면 구조 (개별 탐색 7단계 대응)

| 단계 | 화면 요소 | 1차 구현 |
|---|---|---|
| 1. 카테고리 선택 | 상단 메뉴·메가메뉴·메인 타일·카테고리 탭 | ✅ |
| 2. 지역 선택 | 시·도 → 시·군·구 셀렉트 (전국 기본) | ✅ (시·군·구는 충남부터) |
| 3. 세부 카테고리 | 칩 + 셀렉트 | ✅ |
| 4. 정렬 | 취향 적합도 / 정보 신뢰도 / 이름 · 예시 데이터 제외 | ✅ (거리·가격순은 좌표·가격 데이터 확보 후 3차) |
| 5. 카드 표시 | 사진·카테고리·신뢰 상태·지역·요약·MATCH | ✅ (사진은 일러스트 대체) |
| 6. 상세 화면 | 정보표, 추천 이유, 출처·확인일, 적합도 산출 근거, 방문객 평가(별도) | ✅ |
| 7. 연결 기능 | 지도 3종, 전화, 홈페이지, 공유, 저장 | ✅ 지도·전화·공유 / 저장은 2차 |

검색 화면은 **전체 결과**와 **취향 맞춤 추천(MATCH 80+)**을 분리해 보여줍니다.

---

## 4. 데이터 신뢰 원칙 (구현됨)

모든 장소에 `status`가 있으며 화면에 배지로 표시됩니다.

| 상태 | 의미 | 화면 처리 |
|---|---|---|
| `sample` 예시 데이터 | 화면 구성을 위한 **가상의 장소**. 이름에 `[예시]` 표기 | 노란 배지, 경고 문구, 지도·전화 링크 미제공 |
| `unverified` 세부정보 미검증 | 실존 공공 명소. 이름·지역·성격만 기재 | 파란 배지, "방문 전 확인" 문구, 영업시간 등은 "미확인" |
| `verified` 검증됨 | 출처 + 최종 확인 날짜 보유 | 초록 배지 |

- 방문객 평점(`visitorRating`)은 외부 출처 연동 전까지 비워 두며 임의로 만들지 않습니다.
- 취향 적합도의 속성값은 "운영자 초기 추정치"로 명시하고, 2차 관리자 화면에서 검토합니다.
- 장소 사진은 사용 권한이 확인된 이미지가 없어 카테고리별 일러스트로 대체했습니다.

현재 데이터: 23곳 (예시 8 · 실존 미검증 15), 천안·아산·태안·서산 중심.

## 5. 취향 적합도 (AI MATCH) 산출식

```
MATCH = Σ(기준 가중치 × 장소 속성값[0~100]) ÷ Σ(평가된 기준의 가중치)
```

- 평가되지 않은 기준(null)은 제외하고 재정규화하며, 제외된 가중치 비율을 상세 화면에 표시합니다.
- 먹거리·쉴거리·즐길거리 가중치는 사용자 확인값, 볼거리·머물거리는 **K-ROUTE 제안값(확인 필요)**으로 표시합니다.
  - 볼거리 제안: 자연경관 50 · 한적함 20 · 사진·드라이브 20 · 접근성 10
  - 머물거리 제안: 객실 전망 40 · 조용함 30 · 시설 20 · 가격·접근성 10
- 3차 학습 방식: 방문 후 평가와 저장 기록에서 **가중치 조정 제안**을 생성 → 사용자가 MY STYLE에서 승인해야 반영 (클릭만으로 취향을 확정하지 않음).

### 5-1. 맞춤형 취향 분석 (구현됨)

화면 오른쪽 아래의 **‘맞춤형’ 버튼**은 모든 페이지에 고정되어 따라다닙니다.

1. **질문** — 아직 입력이 적은 주제(먹거리·쉴거리·볼거리·즐길거리·머물거리·지역·동행/비선호)부터 질문하고 예시 문장을 제안
2. **자유 입력** — 떠오르는 생각을 문장으로 입력 (좋아하는 것·싫은 것 모두)
3. **분석** — 문장을 절로 나누고 취향 개념 약 50개 + 지역 사전에서 표현을 찾음. 각 표현 뒤의 서술어로 방향을 판단해 한 문장 안의 '좋아함'과 '피함'을 구분 (예: "어죽집이 정말 좋았어 줄 서는 유명한 집은 별로야" → 어죽 ♥, 유명 맛집 ✕). 강조 표현(정말·제일…)은 강도 1.5배
4. **확인** — "이렇게 이해했어요" 목록에서 맞는 항목만 선택해 반영 (클릭 기록만으로 취향을 확정하지 않는 원칙)
5. **반영·재계산** — 모든 화면의 추천 순위가 즉시 다시 계산되고, 새로 상위에 오른 장소를 NEW로 표시
6. **반복** — 다음 질문으로 이어지며 이해도(7개 주제 입력 범위 기준)가 올라감

맞춤 적합도 계산:

```
조정 가중치 = 기본 가중치 + 입력에 따른 조정(개념당 ±6%p, 강조 시 ±9%p) → 최소 5%, 합계 100%로 재정규화
기본 적합도 = 조정 가중치로 계산한 MATCH
보정 점수   = 선호 유형·분야·지역·키워드 합계 (최대 ±25점)
맞춤 적합도 = 기본 + (100 − 기본) × 보정/(보정+15)      (보정 > 0, 100점 가까이 갈수록 상승폭 감소)
            = 기본 − 기본 × |보정|/(|보정|+40)            (보정 < 0)
```

- 장소 상세 화면에 기본 적합도, 보정 근거 항목, 최종 반영값을 모두 표시합니다.
- 입력 기록은 이 브라우저의 localStorage에만 저장되며 서버로 전송되지 않습니다. MY STYLE에서 기록별 삭제(남은 기록으로 재계산)와 전체 초기화가 가능합니다.
- 한계: 규칙 기반이라 사전에 없는 표현은 "이해하지 못한 부분"으로 따로 보여 줍니다. 3차에서 같은 인터페이스(`analyze(text) → Insight`) 뒤에 Claude API 해석을 연결하고, 2차에서 로그인 계정과 동기화합니다.

---

## 6. 데이터베이스 구조

**2차 구현 완료 (`src/server/schema.ts`)**: users · oauth_accounts · sessions · subcategories · places(인덱스 컬럼 + 상세 jsonb) · place_photos(이미지 bytea + 사용 권한) · pick_folders · picks · taste_entries · meta(스키마 버전).
아래는 전체 목표 구조이며, 3차 이후 항목(discovery_candidates, reviews, routes, share_links 등)은 해당 단계에서 추가합니다.

```sql
-- 사용자 / 권한
users            (id uuid pk, email, display_name, role text check (role in ('user','admin')),
                  locale text default 'ko', created_at)

-- 분류
categories       (key text pk, code, label_ko, label_en, sort)
subcategories    (key text, category_key fk, label_ko, label_en, sort, pk(category_key,key))
regions          (code text pk,  -- 행정표준코드
                  sido, sigungu, name_en, parent_code)

-- 장소
places           (id uuid pk, status text check (status in ('sample','unverified','verified')),
                  category_key fk, name_ko, name_en, region_code fk, address,
                  geom geography(Point,4326),
                  summary_ko, summary_en, menu_ko, menu_en, price_ko, price_en,
                  hours_ko, hours_en, closed_ko, closed_en, phone, parking, reservation,
                  website, is_closed_permanently bool default false,
                  verified_at date, created_by fk users, created_at, updated_at,
                  external_ids jsonb)      -- {"kakao":"…","naver":"…","tourapi":"…"} → 중복 확인 키
place_subcategories (place_id fk, subcategory_key, pk(place_id, subcategory_key))
place_attributes (place_id fk, criterion_key, value smallint check (value between 0 and 100),
                  source text check (source in ('admin','estimate','ai','review_agg')),
                  updated_at, pk(place_id, criterion_key))
place_photos     (id, place_id fk, url, license text, credit, source_url, sort)
place_sources    (id, place_id fk, label, url, checked_at)
visitor_ratings  (place_id fk, provider, score numeric, count int, fetched_at)

-- AI 검색 결과 검토 큐
discovery_candidates (id, query, raw jsonb, proposed jsonb, matched_place_id,
                      state text check (state in ('pending','approved','rejected')),
                      reviewed_by, reviewed_at)

-- 개인 데이터 (RLS: owner_id = auth.uid() 만 접근)
taste_profiles   (user_id pk fk, statements jsonb, updated_at)
taste_weights    (user_id fk, category_key, criterion_key, weight smallint, pk(user_id,category_key,criterion_key))
taste_suggestions(id, user_id, payload jsonb, reason, state, created_at)   -- 학습 제안 → 승인 후 반영
pick_folders     (id, user_id fk, name, kind text, sort)   -- 기본 6종 + 사용자 지정
picks            (folder_id fk, place_id fk, memo, created_at, pk(folder_id, place_id))
reviews          (id, user_id fk, place_id fk, visited_on, rating smallint, criteria jsonb, note, created_at)

-- 코스 / 공유
routes           (id, user_id fk, title, conditions jsonb, is_alternative_of fk routes, created_at)
route_stops      (route_id fk, seq, place_id fk, arrive_at time, stay_min, travel_min, travel_km, cost_est)
share_links      (token text pk, route_id or place_id, locale, expires_at, revoked_at, created_at)
                 -- 공유 페이지는 이 테이블과 연결된 일정만 조회 (취향·기록·다른 저장 장소 비노출)
```

---

## 7. 외부 API · 서비스 (설정 필요 항목)

> 가격·무료 한도는 각 서비스 정책에 따라 바뀌므로 **설정 시점에 공식 페이지에서 반드시 재확인**해야 합니다. 아래는 계획 수립용 개략치입니다.

| 용도 | 서비스 | 단계 | 비용 개략 | 준비물 |
|---|---|---|---|---|
| 관광지·숙박·축제 기본 데이터, 공공 사진 | **한국관광공사 TourAPI** (공공데이터포털) | 3차 | 무료 (일일 호출 한도 있음) | 공공데이터포털 회원가입 → 활용신청 → 서비스 키. 사진은 이미지별 공공누리 유형 확인 |
| 장소 키워드 검색·좌표 | **카카오 로컬 API** | 3차 | 무료 한도 내 사용 가능 | Kakao Developers 앱 생성 → REST API 키 |
| 지도 표시 | 카카오맵 JavaScript SDK (또는 네이버 지도) | 3차 | 무료 한도 내 사용 가능 | JavaScript 키 + 사이트 도메인 등록 |
| 이동시간·거리 (코스 동선) | 카카오모빌리티 길찾기 API 또는 네이버 Directions | 4차 | 유료 구간 존재 — 호출량에 비례 | 별도 이용 신청 |
| 블로그·지역 검색 보완 | 네이버 검색 API (지역·블로그) | 3차 | 무료 (일일 한도) | 네이버 개발자센터 애플리케이션 등록 |
| 해외 손님용 장소 정보·리뷰 | Google Places API (선택) | 3차 | 유료, 월 무료 사용량 있음 · 결제 수단 등록 필요 | Google Cloud 프로젝트 + API 키 (서버 전용) |
| 자연어 취향 해석, 웹 검색 요약·검증, 코스 설계 | **Claude API** (+ 웹 검색 도구) | 3·4차 | 사용량 기반 과금 (토큰·검색 횟수) — 개인 사용 수준이면 월 수 달러~수십 달러 예상 | Anthropic Console API 키 (서버 환경변수) |
| DB·인증·사진 저장 | Supabase (또는 Neon + Auth.js) | 2차 | 무료 플랜으로 시작 가능, 확장 시 월 $25 수준~ | 프로젝트 생성 → URL·키 |
| 소셜 로그인 | 카카오·네이버·구글 OAuth | 2차 | 무료 | 각 개발자 콘솔에 Redirect URI 등록 |
| 카카오톡 공유 | Kakao JavaScript SDK (카카오톡 공유) | 5차 | 무료 | JavaScript 키 + 도메인 등록 |
| 배포 | Vercel | 2차~ | 개인용 무료 플랜으로 시작 가능, 상업 운영 시 유료 | GitHub 연동 |

모든 키는 `.env.local`(로컬) / 호스팅 환경변수(운영)에 두고 서버 코드에서만 사용합니다. 브라우저에 노출되는 키는 카카오맵·카카오 공유 JavaScript 키처럼 **도메인 제한이 걸리는 키에 한정**합니다.

---

### 7-1. 3차 구현 메모

- 외부 호출은 모두 서버에서만 (`src/server/providers.ts`, `src/server/ai.ts`). 키가 없으면 '설정 필요'로 표시하고 호출하지 않음.
- 장소 발굴: `discovery_candidates` 테이블. 승인 시 이름·주소·좌표·전화·출처만 옮겨 **미확인** 장소로 등록, 소개·속성값은 비움. 중복 판단 = 이름 정규화 + 150m 이내 / 같은 시·군 / 전화번호 / 같은 출처 URL.
- AI 정보 확인: Claude(`claude-opus-5-5`) + 웹 검색 도구. 결과 값의 출처 URL이 **실제 검색 결과 목록에 있을 때만** 제안. 관리자가 항목별로 선택해야 반영, 상태는 자동으로 바뀌지 않음. 관리자 1인 하루 40회 제한.
- AI 취향 해석: 구조화 출력(JSON 스키마)으로 취향 사전 개념 id·지역만 선택. 인용이 원문에 없으면 버림. 효과(가중치)는 항상 사전이 결정. 로그인 사용자 하루 30회, 실패 시 규칙 분석.
- 서버 측 대체 모델(fallbacks: "default", beta `server-side-fallback-2026-07-01`)을 켜 두었음 — 안전 분류기가 요청을 거절하면 API가 다른 모델로 자동 재시도.
- 방문 후기 `reviews`: 본인만 조회, 공개 평점과 무관. 저장 시 '방문 완료'(+ '다시 방문') 폴더에 담김. 학습 제안은 선택한 것만 취향 기록으로 저장.
- AI 사용량 `ai_usage`(사용자·날짜·종류별 횟수).
- 외부 방문객 평점(구글 등)은 약관상 저장·재표시 제한·유료라 연동하지 않음.

## 8. 단계별 계획

| 차수 | 범위 | 상태 |
|---|---|---|
| **1차** | 메인, 메뉴바(메가메뉴·모바일), 반응형, 한/영 전환, 카테고리 탐색·필터·정렬, 통합검색, 장소 상세, 지도 검색 링크, 적합도 계산·근거 표시, 링크 공유 | ✅ 완료 |
| **1차+** | 맞춤형 버튼·반복 입력 취향 분석·확인 후 반영·추천 재계산, MY STYLE 학습 결과, GitHub Pages 자동 배포 | ✅ 완료 |
| **2차** | PostgreSQL, 이메일 로그인, 카카오·네이버·구글 로그인(키 설정 시), MY PICK 폴더, 맞춤 취향 계정 동기화, 관리자(장소 CRUD·사진·세부 카테고리·사용자·백업/복구) | ✅ 완료 · 운영 배포는 Vercel·DB 계정 연결 필요 |
| **3차** | 관리자 장소 발굴(TourAPI·카카오·네이버 → 후보 → 중복 확인 → 승인/합치기/제외), 공공누리 사진 가져오기, Claude 웹 검색 최신 정보 확인(출처 대조·항목별 반영), 좌표 찾기, 카카오 지도, 가까운 순 정렬, AI 취향 해석(사전 제한·원문 대조·규칙 대체), MY REVIEW 후기 학습 제안, 가중치 직접 조정 | ✅ 코드 완료 · 외부 키 설정 후 실제 호출 확인 필요 |
| 4차 | AI ROUTE: 조건 입력 → 최적 1 + 대안 2 코스, 이동시간 계산, 장소 교체·순서 변경 시 재계산, 전체 동선 지도 | 예정 |
| 5차 | 카카오톡 공유, 로그인 없는 공유 페이지(만료·삭제), 영문 일정표, PDF·이미지 저장 | 예정 |

데이터 확장 순서: **천안·아산 → 태안·서산 → 충청권 → 전국**. 직접 방문·평가한 장소(`verified` + `reviews`)가 쌓일수록 일반 관광 사이트와의 차별점이 커집니다.
