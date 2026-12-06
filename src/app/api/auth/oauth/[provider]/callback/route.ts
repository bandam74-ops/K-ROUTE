import { NextResponse, type NextRequest } from "next/server";
import { createSession, createUser, safeNext, syncAdminRole } from "@/server/auth";
import { q } from "@/server/db";
import { PROVIDERS, exchangeCode, isConfigured, type ProviderKey } from "@/server/oauth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const key = (await params).provider as ProviderKey;
  const p = PROVIDERS[key];
  const fail = (code: string) => NextResponse.redirect(new URL(`/login?error=${code}`, req.url));
  if (!p || !isConfigured(p)) return fail("provider");

  let saved: { state?: string; next?: string; provider?: string } = {};
  try {
    saved = JSON.parse(req.cookies.get("kr_oauth")?.value ?? "{}");
  } catch {}
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== saved.state || saved.provider !== key) return fail("state");

  try {
    const token = await exchangeCode(p, req.nextUrl.origin, code, state);
    const profile = await p.profile(token);
    const linked = await q<{ user_id: string; email: string | null }>(
      `select o.user_id::text, u.email from oauth_accounts o join users u on u.id = o.user_id where provider = $1 and provider_user_id = $2`,
      [key, profile.id],
    );
    let userId: string;
    if (linked[0]) {
      userId = linked[0].user_id;
      await syncAdminRole(userId, linked[0].email);
    } else {
      // 이메일이 같아도 기존 계정에 자동 연결하지 않는다 (계정 탈취 방지). 이메일이 이미 쓰이면 비워 둔다.
      const taken = profile.email ? await q(`select 1 from users where email = $1`, [profile.email.toLowerCase()]) : [];
      userId = await createUser({ email: taken.length ? null : profile.email, name: profile.name, passwordHash: null });
      await q(`insert into oauth_accounts(provider, provider_user_id, user_id) values ($1,$2,$3)`, [key, profile.id, userId]);
    }
    await createSession(userId);
    const res = NextResponse.redirect(new URL(safeNext(saved.next), req.url));
    res.cookies.delete("kr_oauth");
    return res;
  } catch (e) {
    console.error("oauth callback failed", key, e);
    return fail("oauth");
  }
}
