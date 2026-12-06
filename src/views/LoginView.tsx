"use client";

import { PlannedNotice } from "@/components/ui";
import { usePrefs } from "@/lib/prefs";

export default function LoginPage() {
  const { locale } = usePrefs();
  const ko = locale === "ko";
  return (
    <div className="container-page max-w-lg py-16 space-y-6">
      <h1 className="font-serif text-3xl text-forest-900">{ko ? "로그인" : "Log in"}</h1>
      <PlannedNotice phase={2} title={ko ? "로그인은 2차 개발에서 연결됩니다" : "Login arrives in phase 2"} locale={locale}>
        <p>{ko ? "카카오·네이버·구글 소셜 로그인과 관리자 계정을 지원할 예정입니다. 현재는 로그인 없이 장소 탐색만 가능합니다." : "Kakao, Naver and Google sign-in plus an admin account are planned. Browsing works without login."}</p>
      </PlannedNotice>
    </div>
  );
}
