import "server-only";

/**
 * 소셜 로그인 (OAuth 2.0 Authorization Code).
 * 각 서비스의 키가 환경변수에 설정된 경우에만 로그인 버튼이 활성화된다.
 */
export type ProviderKey = "kakao" | "naver" | "google";

type Provider = {
  key: ProviderKey;
  label: string;
  clientId?: string;
  clientSecret?: string;
  authorizeUrl: string;
  tokenUrl: string;
  scope?: string;
  profile: (accessToken: string) => Promise<{ id: string; email: string | null; name: string }>;
};

async function getJson(url: string, token: string) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!r.ok) throw new Error(`profile ${r.status}`);
  return r.json();
}

export const PROVIDERS: Record<ProviderKey, Provider> = {
  kakao: {
    key: "kakao",
    label: "카카오",
    clientId: process.env.KAKAO_CLIENT_ID,
    clientSecret: process.env.KAKAO_CLIENT_SECRET,
    authorizeUrl: "https://kauth.kakao.com/oauth/authorize",
    tokenUrl: "https://kauth.kakao.com/oauth/token",
    profile: async (t) => {
      const j = await getJson("https://kapi.kakao.com/v2/user/me", t);
      const acc = j.kakao_account ?? {};
      return {
        id: String(j.id),
        email: acc.is_email_verified && acc.email ? acc.email : null,
        name: acc.profile?.nickname ?? j.properties?.nickname ?? "카카오 사용자",
      };
    },
  },
  naver: {
    key: "naver",
    label: "네이버",
    clientId: process.env.NAVER_CLIENT_ID,
    clientSecret: process.env.NAVER_CLIENT_SECRET,
    authorizeUrl: "https://nid.naver.com/oauth2.0/authorize",
    tokenUrl: "https://nid.naver.com/oauth2.0/token",
    profile: async (t) => {
      const j = await getJson("https://openapi.naver.com/v1/nid/me", t);
      const r = j.response ?? {};
      return { id: String(r.id), email: r.email ?? null, name: r.nickname ?? r.name ?? "네이버 사용자" };
    },
  },
  google: {
    key: "google",
    label: "Google",
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
    profile: async (t) => {
      const j = await getJson("https://openidconnect.googleapis.com/v1/userinfo", t);
      return { id: String(j.sub), email: j.email_verified ? j.email : null, name: j.name ?? "Google 사용자" };
    },
  },
};

export function isConfigured(p: Provider) {
  // 카카오는 Client Secret 선택 사항, 네이버·구글은 필수
  return Boolean(p.clientId && (p.key === "kakao" || p.clientSecret));
}

export function configuredProviders(): { key: ProviderKey; label: string; enabled: boolean }[] {
  return (Object.values(PROVIDERS) as Provider[]).map((p) => ({ key: p.key, label: p.label, enabled: isConfigured(p) }));
}

export function redirectUri(origin: string, key: ProviderKey) {
  const base = process.env.APP_URL?.replace(/\/$/, "") || origin;
  return `${base}/api/auth/oauth/${key}/callback`;
}

export function authorizeUrl(p: Provider, origin: string, state: string) {
  const u = new URL(p.authorizeUrl);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", p.clientId!);
  u.searchParams.set("redirect_uri", redirectUri(origin, p.key));
  u.searchParams.set("state", state);
  if (p.scope) u.searchParams.set("scope", p.scope);
  return u.toString();
}

export async function exchangeCode(p: Provider, origin: string, code: string, state: string): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: p.clientId!,
    redirect_uri: redirectUri(origin, p.key),
    code,
    state,
  });
  if (p.clientSecret) body.set("client_secret", p.clientSecret);
  const r = await fetch(p.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body,
    cache: "no-store",
  });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error(`token ${r.status}`);
  return j.access_token as string;
}
