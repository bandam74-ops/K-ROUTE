import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/server/auth";
import { configuredProviders } from "@/server/oauth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "로그인" };

type Search = Promise<Record<string, string | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCurrentUser()) redirect(next);
  return <LoginForm next={next} providers={configuredProviders()} error={sp.error} />;
}
