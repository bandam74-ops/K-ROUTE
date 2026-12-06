# K-ROUTE 운영 배포 안내 (2차~3차)

2차부터 로그인·데이터베이스·관리자 기능이 생겨 **서버가 필요**합니다. GitHub Pages(정적 호스팅)로는 운영할 수 없으므로 아래 구성을 권장합니다.

| 구성 | 서비스 | 비용 개략* |
|---|---|---|
| 웹 서버 | **Vercel** (GitHub 저장소 연결, `main` 푸시 시 자동 배포) | 개인용 Hobby 무료로 시작 가능, 상업적 운영 시 Pro 유료 |
| 데이터베이스 | **Neon** PostgreSQL (Vercel Marketplace에서 바로 연결) 또는 Supabase | 무료 플랜으로 시작 가능 |
| 소셜 로그인 | 카카오·네이버·구글 개발자 콘솔 | 무료 |

\* 요금·무료 한도는 바뀔 수 있으니 가입 시 각 서비스 요금 페이지에서 확인하세요.

---

## 1단계 — Vercel에 저장소 연결 (약 5분)

1. https://vercel.com 에서 **GitHub 계정으로 가입/로그인**
2. **Add New → Project → `bandam74-ops/K-ROUTE` Import**
3. Framework는 자동으로 **Next.js**가 선택됨 → 아직 **Deploy 누르지 말고** 2단계로

## 2단계 — 데이터베이스 연결 (약 3분)

1. Vercel 프로젝트 화면 → **Storage → Create Database → Neon (Postgres)** 선택 → 지역은 **Seoul(ap-northeast-2)** 또는 가까운 곳
2. 프로젝트에 연결하면 `DATABASE_URL` 환경변수가 자동으로 추가됩니다
   - Supabase를 쓰는 경우: Supabase 프로젝트 → Connect → **Transaction pooler** 연결 문자열을 `DATABASE_URL`로 직접 입력
3. 첫 접속 시 K-ROUTE가 **테이블 생성과 초기 데이터 적재를 자동으로** 수행합니다 (별도 작업 없음)

## 3단계 — 환경변수 설정

Vercel 프로젝트 → **Settings → Environment Variables**

| 이름 | 값 | 필수 |
|---|---|---|
| `DATABASE_URL` | 2단계에서 자동 입력됨 | ✅ |
| `ADMIN_EMAILS` | 관리자로 쓸 이메일 (쉼표로 여러 개) | ✅ |
| `APP_URL` | 배포 주소, 예: `https://k-route.vercel.app` | 소셜 로그인 사용 시 |
| `KAKAO_CLIENT_ID` / `KAKAO_CLIENT_SECRET` | 4단계 참고 | 선택 |
| `NAVER_CLIENT_ID` / `NAVER_CLIENT_SECRET` | 4단계 참고 | 선택 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | 4단계 참고 | 선택 |

설정 후 **Deployments → Redeploy**. 배포 주소로 접속해 `ADMIN_EMAILS`의 이메일로 **회원가입**하면 상단에 **ADMIN** 버튼이 나타납니다.

## 4단계 — 소셜 로그인 (원하는 서비스만)

모든 서비스의 Redirect URI 형식: `{APP_URL}/api/auth/oauth/{서비스}/callback`

### 카카오
1. https://developers.kakao.com → 내 애플리케이션 → 애플리케이션 추가
2. **앱 키 → REST API 키** = `KAKAO_CLIENT_ID`
3. 카카오 로그인 → 활성화 ON → Redirect URI: `https://(주소)/api/auth/oauth/kakao/callback`
4. 동의항목: 닉네임(필수), 카카오계정 이메일(선택)
5. (권장) 보안 → Client Secret 생성·활성화 → `KAKAO_CLIENT_SECRET`
6. 플랫폼 → Web → 사이트 도메인 등록

### 네이버
1. https://developers.naver.com → Application → 애플리케이션 등록
2. 사용 API: **네이버 로그인**, 제공 정보: 이메일·별명
3. 서비스 URL: 배포 주소 / Callback URL: `https://(주소)/api/auth/oauth/naver/callback`
4. Client ID / Client Secret → `NAVER_CLIENT_ID` / `NAVER_CLIENT_SECRET`
5. 다른 사람이 쓰려면 **검수 요청**이 필요합니다 (개발 중에는 등록된 멤버만 로그인 가능)

### Google
1. https://console.cloud.google.com → 프로젝트 생성 → API 및 서비스 → **OAuth 동의 화면** 구성 (외부)
2. 사용자 인증 정보 → **OAuth 클라이언트 ID** → 웹 애플리케이션
3. 승인된 리디렉션 URI: `https://(주소)/api/auth/oauth/google/callback`
4. 클라이언트 ID / 보안 비밀 → `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`

환경변수를 추가하고 재배포하면 로그인 화면의 해당 버튼이 "설정 필요" → "○○로 계속하기"로 바뀝니다.

---

## 3차 외부 연동

키를 넣은 기능만 켜지고, 나머지는 화면에 "설정 필요"로 표시됩니다. 모두 Vercel → Settings → Environment Variables에 넣고 **Redeploy** 하세요.

| 기능 | 환경변수 | 어디서 받나 | 비용 개략* |
|---|---|---|---|
| 장소 발굴·좌표 (관광공사) | `TOURAPI_SERVICE_KEY` | 공공데이터포털(data.go.kr) → ‘한국관광공사_국문 관광정보 서비스_GW’ 활용신청 → **일반 인증키(Decoding)** | 무료 (일일 호출 한도) |
| 장소 발굴·좌표 (카카오) | `KAKAO_REST_API_KEY` | Kakao Developers → 내 애플리케이션 → 앱 키 → **REST API 키** (카카오 로그인 앱과 같은 키면 생략 가능) | 무료 한도 내 |
| 장소 발굴·좌표 (네이버) | `NAVER_SEARCH_CLIENT_ID` / `NAVER_SEARCH_CLIENT_SECRET` | 네이버 개발자센터 → 애플리케이션 등록 → 사용 API **검색** | 무료 (일 25,000회) |
| 지도 표시 | `KAKAO_JS_KEY` | Kakao Developers → 앱 키 → **JavaScript 키**, 플랫폼 → Web → **사이트 도메인 등록 필수** (예: https://k-route.vercel.app) | 무료 한도 내 |
| AI 취향 해석 · 최신 정보 확인 | `ANTHROPIC_API_KEY` | https://console.anthropic.com → API Keys (결제 수단 등록 필요) | 사용량 과금 |

* 요금·한도는 바뀔 수 있으니 가입 시 각 서비스 요금 페이지에서 확인하세요.

**Claude 비용 감각** (모델 Claude Opus 5.5: 입력 100만 토큰당 $4, 출력 $20, 웹 검색은 검색 횟수당 별도 과금)
- 맞춤형 AI 해석 1회: 짧은 입력·출력이라 대략 1~3센트 수준
- 장소 최신 정보 확인 1회: 웹 검색 여러 번 + 검색 결과 읽기로 대략 수십 센트 수준
- 비용 보호: AI 해석은 로그인 사용자 1인 하루 30회, 정보 확인은 관리자 1인 하루 40회로 제한
- Anthropic Console에서 월 사용 한도(Spend limit)를 꼭 설정해 두세요

**사용 순서 (관리자)**
1. 관리자 → **장소 발굴** → 검색어(예: ‘천안 어죽’) → 후보 검색
2. 후보마다 카테고리·지역 확인 → **미확인 장소로 등록** / 이미 있는 장소면 **기존 장소에 합치기** / 아니면 **제외**
3. 등록된 장소 편집 화면에서 소개·추천 이유·속성값 작성 → **AI 웹 검색으로 확인**으로 전화·영업시간 등 확인 → 맞는 항목만 반영
4. 직접 확인이 끝나면 상태를 ‘검증됨’ + 확인 날짜로 저장

**데이터 이용 주의**: 카카오·네이버 검색 결과의 저장·표시 조건은 각 서비스 약관을 따릅니다. K-ROUTE는 이름·주소·좌표·전화와 출처 링크만 옮기고 사진·리뷰는 가져오지 않습니다. 사진은 TourAPI의 **공공누리 제1·3유형** 이미지만 출처 표기와 함께 가져옵니다.

---

## 보안 메모

- 비밀번호는 scrypt로 암호화 저장, 로그인 시도는 15분 10회로 제한
- 세션은 HttpOnly 쿠키, DB에는 토큰의 해시만 저장
- 소셜 로그인은 이메일이 같아도 기존 계정에 **자동 연결하지 않음** (계정 탈취 방지)
- 개인 취향·MY PICK은 본인만 조회 가능, 관리자 화면에는 개수만 표시
- 모든 데이터 변경은 서버에서 로그인·관리자 권한을 다시 확인
- API 키·DB 주소는 서버 환경변수에만 저장 (브라우저로 전달되지 않음)

## 백업

- **콘텐츠**(장소·세부 카테고리·사진): 관리자 → 백업·복구 → JSON 내려받기
- **사용자 데이터**(계정·취향·MY PICK): Neon/Supabase의 자동 백업·시점 복구 기능 사용

## 로컬 실행 (참고)

```bash
npm install
cp .env.example .env.local    # ADMIN_EMAILS 에 본인 이메일 입력
npm run dev                   # http://localhost:3000 — DATABASE_URL 이 없으면 내장 PostgreSQL 사용
```
