"use client";

import { PlannedNotice } from "@/components/ui";
import { usePrefs } from "@/lib/prefs";

export default function MyPickPage() {
  const { locale } = usePrefs();
  const ko = locale === "ko";
  const folders = ko
    ? ["가보고 싶은 장소", "방문 완료 장소", "다시 방문하고 싶은 장소", "부부 데이트 추천", "외국인 손님 추천", "VIP 접대 추천", "+ 사용자 지정 폴더"]
    : ["Want to go", "Visited", "Go again", "Couple dates", "For foreign guests", "VIP hosting", "+ Custom folder"];
  return (
    <div className="container-page py-10 space-y-8">
      <div>
        <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">MY PICK</div>
        <h1 className="font-serif text-3xl md:text-4xl text-forest-900">{ko ? "나의 장소 저장" : "My saved places"}</h1>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {folders.map((f) => (
          <li key={f} className="rounded-2xl bg-white p-5 ring-1 ring-ivory-200 text-ink-600">
            <div className="text-2xl">📁</div>
            <div className="mt-2 font-medium text-forest-900">{f}</div>
            <div className="text-xs">0</div>
          </li>
        ))}
      </ul>
      <PlannedNotice phase={2} title={ko ? "장소 저장은 로그인·DB 연동 후 동작합니다" : "Saving works after login & DB (phase 2)"} locale={locale}>
        <p>{ko ? "저장한 장소를 폴더별로 분류하고, 선택한 장소로 직접 여행 코스를 만드는 기능이 2차·4차에 추가됩니다." : "Folders arrive in phase 2; building a route from saved places in phase 4."}</p>
      </PlannedNotice>
    </div>
  );
}
