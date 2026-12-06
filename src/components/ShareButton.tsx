"use client";

import { useState } from "react";

/**
 * 링크 복사 / 모바일 기본 공유 시트 (Web Share API) — 별도 API 키 없이 동작.
 * 카카오톡 공유는 5차에서 Kakao JavaScript SDK 키 설정 후 추가된다.
 */
export default function ShareButton({ title, text, ko }: { title: string; text: string; ko: boolean }) {
  const [msg, setMsg] = useState("");

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMsg(ko ? "링크가 복사되었습니다" : "Link copied");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg(ko ? "공유에 실패했습니다" : "Share failed");
    }
    setTimeout(() => setMsg(""), 2500);
  }

  return (
    <span className="relative inline-flex">
      <button onClick={share} className="rounded-full bg-white px-4 py-2 text-sm ring-1 ring-ivory-300 hover:ring-gold-500">
        🔗 {ko ? "공유 / 링크 복사" : "Share / Copy link"}
      </button>
      {msg && <span role="status" className="absolute -bottom-7 left-0 whitespace-nowrap text-xs text-forest-700">{msg}</span>}
    </span>
  );
}
