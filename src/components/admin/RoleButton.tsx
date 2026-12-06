"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setUserRole } from "@/server/actions/admin";

export default function RoleButton({ userId, role }: { userId: string; role: "user" | "admin" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = role === "admin" ? "user" : "admin";
  return (
    <button
      disabled={pending}
      onClick={() =>
        confirm(next === "admin" ? "관리자 권한을 부여할까요?" : "관리자 권한을 해제할까요?") &&
        start(async () => {
          const r = await setUserRole(userId, next);
          if (!r.ok) alert(r.error);
          router.refresh();
        })
      }
      className={`rounded-full px-3 py-1 text-xs font-semibold ${role === "admin" ? "bg-gold-500 text-forest-950" : "bg-ivory-200 text-ink-600"}`}
    >
      {role === "admin" ? "관리자 → 해제" : "일반 → 관리자로"}
    </button>
  );
}
