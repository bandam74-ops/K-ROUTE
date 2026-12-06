# K-ROUTE 운영 배포 안내 (2차~)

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
