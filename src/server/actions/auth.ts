"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearAttempts, createSession, createUser, destroySession, hashPassword, safeNext, syncAdminRole, tooManyAttempts, verifyPassword } from "../auth";
import { q } from "../db";

export type AuthState = { error?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function clientKey(email: string) {
  const h = await headers();
  return `${email}|${h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`;
}

export async function signup(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 40);
  const password = String(form.get("password") ?? "");
  if (!EMAIL.test(email)) return { error: "이메일 형식을 확인해 주세요." };
  if (!name) return { error: "이름(닉네임)을 입력해 주세요." };
  if (password.length < 8) return { error: "비밀번호는 8자 이상이어야 합니다." };
  if (password.length > 200) return { error: "비밀번호가 너무 깁니다." };
  const exists = await q(`select 1 from users where email = $1`, [email]);
  if (exists.length) return { error: "이미 가입된 이메일입니다. 로그인해 주세요." };
  const id = await createUser({ email, name, passwordHash: await hashPassword(password) });
  await createSession(id);
  redirect(safeNext(form.get("next")));
}

export async function login(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const key = await clientKey(email);
  if (tooManyAttempts(key)) return { error: "로그인 시도가 너무 많습니다. 15분 후 다시 시도해 주세요." };
  const rows = await q<{ id: string; password_hash: string | null; email: string }>(`select id::text, password_hash, email from users where email = $1`, [email]);
  const ok = await verifyPassword(password, rows[0]?.password_hash ?? null);
  if (!rows[0] || !ok) return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  clearAttempts(key);
  await syncAdminRole(rows[0].id, rows[0].email);
  await createSession(rows[0].id);
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
