import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { SessionUser } from "@/lib/types";
import { q } from "./db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "kr_session";
const SESSION_DAYS = 30;

// ── 비밀번호 (scrypt, 솔트 16바이트)
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  if (!stored?.startsWith("scrypt$")) {
    // 계정 존재 여부가 응답 시간으로 드러나지 않도록 동일한 연산 수행
    await scrypt(pw, randomBytes(16), 64);
    return false;
  }
  const [, saltB64, hashB64] = stored.split("$");
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(pw, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(expected, actual);
}

// ── 관리자 지정: ADMIN_EMAILS (쉼표 구분)에 포함된 이메일은 로그인 시 관리자 권한
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}

const DEFAULT_FOLDERS: { name: string; kind: string }[] = [
  { name: "가보고 싶은 장소", kind: "want" },
  { name: "방문 완료 장소", kind: "visited" },
  { name: "다시 방문하고 싶은 장소", kind: "revisit" },
  { name: "부부 데이트 추천", kind: "couple" },
  { name: "외국인 손님 추천", kind: "foreigner" },
  { name: "VIP 접대 추천", kind: "vip" },
];

/** 새 사용자 생성 + 기본 MY PICK 폴더 6종 */
export async function createUser(input: { email: string | null; name: string; passwordHash: string | null }): Promise<string> {
  const role = isAdminEmail(input.email) ? "admin" : "user";
  const rows = await q<{ id: string }>(
    `insert into users(email, name, password_hash, role) values ($1,$2,$3,$4) returning id::text`,
    [input.email?.toLowerCase() ?? null, input.name, input.passwordHash, role],
  );
  const id = rows[0].id;
  let i = 0;
  for (const f of DEFAULT_FOLDERS) {
    await q(`insert into pick_folders(user_id, name, kind, sort) values ($1,$2,$3,$4)`, [id, f.name, f.kind, i++]);
  }
  return id;
}

/** ADMIN_EMAILS 변경 시 다음 로그인부터 반영 */
export async function syncAdminRole(userId: string, email: string | null) {
  if (isAdminEmail(email)) await q(`update users set role = 'admin' where id = $1 and role <> 'admin'`, [userId]);
}

// ── 세션
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await q(`insert into sessions(id, user_id, expires_at) values ($1,$2,$3)`, [sha256(token), userId, expires.toISOString()]);
  await q(`delete from sessions where expires_at < now()`);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await q(`delete from sessions where id = $1`, [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

/** 현재 로그인 사용자 (요청당 1회 조회) */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await q<SessionUser>(
    `select u.id::text as id, u.name, u.email, u.role
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
});

export async function requireUser(next = "/"): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser("/admin");
  if (u.role !== "admin") redirect("/?denied=admin");
  return u;
}

/** 로그인 시도 제한 (프로세스 메모리 기준: 15분에 10회) */
const attempts = new Map<string, { n: number; until: number }>();
export function tooManyAttempts(key: string): boolean {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.until < now) {
    attempts.set(key, { n: 1, until: now + 15 * 60_000 });
    return false;
  }
  a.n++;
  return a.n > 10;
}
export function clearAttempts(key: string) {
  attempts.delete(key);
}

/** 로그인 후 이동 경로 — 같은 사이트 내부 경로만 허용 (오픈 리다이렉트 방지) */
export function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}
