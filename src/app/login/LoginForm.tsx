"use client";

import { useActionState, useState } from "react";
import { usePrefs } from "@/lib/prefs";
import { login, signup, type AuthState } from "@/server/actions/auth";

const ERRORS: Record<string, string> = {
  provider: "이 소셜 로그인은 아직 설정되지 않았습니다.",
  state: "로그인 요청이 만료되었습니다. 다시 시도해 주세요.",
  oauth: "소셜 로그인에 실패했습니다. 다시 시도해 주세요.",
};

const ICON: Record<string, string> = { kakao: "bg-[#FEE500] text-[#191919]", naver: "bg-[#03C75A] text-white", google: "bg-white text-ink-900 ring-1 ring-ivory-300" };

export default function LoginForm({ next, providers, error }: { next: string; providers: { key: string; label: string; enabled: boolean }[]; error?: string }) {
  const { locale, entries } = usePrefs();
  const ko = locale === "ko";
  const [mode, setMode] = useState<"login" | "signup">("login");
  // 제출 후 폼이 초기화되어도 이메일·이름은 유지 (비밀번호만 다시 입력)
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loginState, loginAction, loginPending] = useActionState<AuthState, FormData>(login, undefined);
  const [signupState, signupAction, signupPending] = useActionState<AuthState, FormData>(signup, undefined);
  const state = mode === "login" ? loginState : signupState;
  const pending = mode === "login" ? loginPending : signupPending;
  const field = "w-full rounded-xl border border-ivory-300 bg-white px-4 py-2.5 outline-none focus:border-gold-500";

  return (
    <div className="container-page max-w-md py-14">
      <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">MY K-ROUTE</div>
      <h1 className="font-serif text-3xl text-forest-900">{mode === "login" ? (ko ? "로그인" : "Log in") : ko ? "회원가입" : "Sign up"}</h1>
      <p className="mt-2 text-sm text-ink-600">
        {ko ? "로그인하면 MY PICK 저장과 맞춤 취향이 내 계정에 보관되어 어느 기기에서나 이어집니다." : "Log in to keep MY PICK and your taste profile on every device."}
      </p>
      {entries.length > 0 && (
        <p className="mt-3 rounded-xl bg-forest-100 px-4 py-2 text-xs text-forest-800">
          {ko ? `이 브라우저의 맞춤 취향 기록 ${entries.length}건은 로그인하면 계정으로 옮겨집니다.` : `${entries.length} taste entries in this browser will move to your account.`}
        </p>
      )}
      {error && ERRORS[error] && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{ERRORS[error]}</p>}

      <div className="mt-6 space-y-2">
        {providers.map((p) =>
          p.enabled ? (
            <a key={p.key} href={`/api/auth/oauth/${p.key}?next=${encodeURIComponent(next)}`} className={`block rounded-xl py-2.5 text-center text-sm font-semibold ${ICON[p.key]}`}>
              {ko ? `${p.label}로 계속하기` : `Continue with ${p.label}`}
            </a>
          ) : (
            <div key={p.key} className="rounded-xl bg-ivory-200 py-2.5 text-center text-sm text-ink-400" title={ko ? "관리자가 API 키를 설정하면 활성화됩니다" : "Enabled once API keys are configured"}>
              {ko ? `${p.label} 로그인 · 설정 필요` : `${p.label} · not configured`}
            </div>
          ),
        )}
      </div>

      <div className="my-6 flex items-center gap-3 text-xs text-ink-400">
        <span className="h-px flex-1 bg-ivory-300" />
        {ko ? "또는 이메일로" : "or with email"}
        <span className="h-px flex-1 bg-ivory-300" />
      </div>

      <form action={mode === "login" ? loginAction : signupAction} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        {mode === "signup" && <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder={ko ? "이름 (닉네임)" : "Name"} className={field} autoComplete="nickname" />}
        <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder={ko ? "이메일" : "Email"} className={field} autoComplete="email" />
        <input
          name="password"
          type="password"
          required
          minLength={mode === "signup" ? 8 : 1}
          placeholder={mode === "signup" ? (ko ? "비밀번호 (8자 이상)" : "Password (8+ chars)") : ko ? "비밀번호" : "Password"}
          className={field}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
        {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        <button disabled={pending} className="w-full rounded-xl bg-forest-800 py-3 font-semibold text-ivory-50 hover:bg-forest-700 disabled:bg-ivory-300">
          {pending ? "…" : mode === "login" ? (ko ? "로그인" : "Log in") : ko ? "가입하기" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-600">
        {mode === "login" ? (ko ? "처음이신가요? " : "New here? ") : ko ? "이미 계정이 있으신가요? " : "Have an account? "}
        <button onClick={() => setMode(mode === "login" ? "signup" : "login")} className="font-semibold text-forest-700 underline underline-offset-4">
          {mode === "login" ? (ko ? "회원가입" : "Sign up") : ko ? "로그인" : "Log in"}
        </button>
      </p>
      <p className="mt-6 text-center text-[11px] text-ink-400">
        {ko ? "비밀번호는 암호화(scrypt)되어 저장되며, 취향·저장 기록은 본인만 볼 수 있습니다." : "Passwords are hashed (scrypt); your data is private to you."}
      </p>
    </div>
  );
}
