import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/server/auth";
import { PROVIDERS, authorizeUrl, isConfigured, type ProviderKey } from "@/server/oauth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const p = PROVIDERS[(await params).provider as ProviderKey];
  if (!p || !isConfigured(p)) return NextResponse.redirect(new URL("/login?error=provider", req.url));
  const state = randomBytes(16).toString("base64url");
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const res = NextResponse.redirect(authorizeUrl(p, req.nextUrl.origin, state));
  res.cookies.set("kr_oauth", JSON.stringify({ state, next, provider: p.key }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
