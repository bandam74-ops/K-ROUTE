"use client";

import { useSearchParams } from "next/navigation";
import { PlannedNotice } from "@/components/ui";
import { ROUTE_THEMES } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";

export default function RoutePage() {
  const sp = useSearchParams();
  const { locale } = usePrefs();
  const ko = locale === "ko";
  const theme = ROUTE_THEMES.find((x) => x.key === sp.get("theme"));

  const field = "w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-sm";
  const label = "mb-1 block text-xs font-semibold text-ink-600";
  const chips = (items: string[], name: string) => (
    <div className="flex flex-wrap gap-2">
      {items.map((x, i) => (
        <label key={x} className="cursor-pointer">
          <input type="radio" name={name} defaultChecked={i === 0} className="peer sr-only" disabled />
          <span className="block rounded-full px-3 py-1 text-sm ring-1 ring-ivory-300 peer-checked:bg-forest-800 peer-checked:text-ivory-50">{x}</span>
        </label>
      ))}
    </div>
  );

  return (
    <div className="container-page py-10 space-y-8">
      <div>
        <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">AI ROUTE</div>
        <h1 className="font-serif text-3xl md:text-4xl text-forest-900">{ko ? "나의 취향에 맞는 특별한 하루를 설계합니다" : "Design a special day around your taste"}</h1>
        {theme && <p className="mt-2 text-sm text-forest-700">{ko ? "선택한 테마: " : "Theme: "}<strong>{theme.label[locale]}</strong></p>}
      </div>

      <PlannedNotice phase={4} title={ko ? "AI 추천 코스는 4차 개발에서 실제로 동작합니다" : "AI routes become functional in phase 4"} locale={locale}>
        <p>{ko ? "아래 입력 화면은 최종 기능의 구성을 미리 보여주는 것으로, 현재는 코스를 생성하지 않습니다." : "The form below previews the final feature; it does not generate routes yet."}</p>
        <p>{ko ? "필요 조건: 3차의 웹 검색·지도 API(이동시간 계산)와 AI API 연동이 선행되어야 합니다." : "Requires phase 3 web search, map routing API and AI API integration first."}</p>
      </PlannedNotice>

      <form className="grid gap-5 rounded-2xl bg-ivory-50 p-6 ring-1 ring-ivory-200 md:grid-cols-2" aria-disabled>
        <fieldset disabled className="contents">
          <div><label className={label}>{ko ? "출발지" : "Start"}</label><input className={field} placeholder={ko ? "예: 천안시 서북구" : "e.g. Cheonan"} /></div>
          <div><label className={label}>{ko ? "여행 지역" : "Region"}</label><input className={field} placeholder={ko ? "예: 천안·아산 / 전국 추천" : "e.g. Cheonan·Asan / anywhere"} /></div>
          <div><label className={label}>{ko ? "방문 날짜" : "Date"}</label><input type="date" className={field} /></div>
          <div><label className={label}>{ko ? "인원수" : "People"}</label><input type="number" min={1} defaultValue={2} className={field} /></div>
          <div className="md:col-span-2"><span className={label}>{ko ? "동행 대상" : "Companions"}</span>{chips(ko ? ["부부", "가족", "외국인 손님", "VIP", "혼자"] : ["Couple", "Family", "Foreign guests", "VIP", "Solo"], "with")}</div>
          <div className="md:col-span-2"><span className={label}>{ko ? "여행 기간" : "Duration"}</span>{chips(ko ? ["3시간", "반나절", "당일", "1박 2일", "2박 3일 이상"] : ["3 hours", "Half day", "Day", "1 night", "2+ nights"], "dur")}</div>
          <div className="md:col-span-2"><span className={label}>{ko ? "여행 목적" : "Purpose"}</span>{chips(ko ? ["종합 추천", "맛집", "힐링", "쇼핑", "자연경관", "액티비티", "문화체험"] : ["All-round", "Food", "Healing", "Shopping", "Scenery", "Activity", "Culture"], "purpose")}</div>
          <div><label className={label}>{ko ? "이동수단" : "Transport"}</label><select className={field}><option>{ko ? "자가용" : "Car"}</option><option>{ko ? "대중교통" : "Public transit"}</option></select></div>
          <div><label className={label}>{ko ? "1인 예산" : "Budget / person"}</label><select className={field}><option>{ko ? "제한 없음" : "No limit"}</option></select></div>
          <div><label className={label}>{ko ? "꼭 방문할 장소" : "Must visit"}</label><input className={field} /></div>
          <div><label className={label}>{ko ? "제외할 장소" : "Exclude"}</label><input className={field} /></div>
          <div className="md:col-span-2"><label className={label}>{ko ? "기타 요청사항 (자연어)" : "Other requests"}</label><textarea rows={3} className={field} placeholder={ko ? "예: 점심은 어죽, 오후엔 호수가 보이는 카페, 마무리는 온천" : "e.g. eojuk lunch, lake café, finish at a hot spring"} /></div>
          <button className="md:col-span-2 cursor-not-allowed rounded-full bg-ivory-300 py-3 font-semibold text-ink-600">
            {ko ? "나만의 추천 코스 만들기 (4차 개발 예정)" : "Build my route (phase 4)"}
          </button>
        </fieldset>
      </form>

      <section className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200 text-sm text-ink-600">
        <h2 className="font-semibold text-forest-900">{ko ? "4차 완성 시 결과 화면 구성" : "Planned result screen"}</h2>
        <ul className="mt-2 grid gap-1 md:grid-cols-2 list-disc pl-5">
          {(ko
            ? ["최적 코스 1개 + 대안 코스 2개", "시간대별 방문 일정·예상 체류시간", "장소 간 이동거리·예상 이동시간", "예상 비용·영업시간·예약 필요 여부", "전체 이동 동선 지도", "장소 교체 · 순서 변경 시 일정 자동 재계산"]
            : ["1 best route + 2 alternatives", "Timed schedule & stay duration", "Distance & travel time between stops", "Cost, hours, reservation needs", "Full route map", "Swap / reorder with auto re-timing"]
          ).map((x) => <li key={x}>{x}</li>)}
        </ul>
      </section>
    </div>
  );
}
