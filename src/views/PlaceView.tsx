"use client";

import Link from "next/link";
import { PlaceGrid } from "@/components/PlaceCard";
import KakaoMap from "@/components/KakaoMap";
import PickButton from "@/components/PickButton";
import ReviewPanel from "@/components/ReviewPanel";
import ShareButton from "@/components/ShareButton";
import { PlaceVisual, StatusBadge } from "@/components/ui";
import { mapLinks } from "@/lib/mapLinks";
import { usePrefs } from "@/lib/prefs";
import { regionLabel } from "@/lib/regions";
import { relatedPlaces } from "@/lib/repository";
import type { Text } from "@/lib/types";

export default function PlaceView({ id }: { id: string }) {
  const { locale, score, setCoachOpen, places, getCat, subText, user } = usePrefs();
  const place = places.find((p) => p.id === id)!;
  const ko = locale === "ko";
  const cat = getCat(place.category)!;
  const links = mapLinks(place);
  const related = relatedPlaces(place, places, score);
  const pm = score(place);
  const match = pm.base;

  const unknown = ko ? "미확인" : "Not confirmed";
  const tx = (v?: Text) => (v ? v[locale] : undefined);
  const rows: [string, string | undefined][] = [
    [ko ? "주소" : "Address", place.address],
    [ko ? "대표 메뉴" : "Signature", tx(place.menu)],
    [ko ? "가격" : "Price", tx(place.price)],
    [ko ? "영업시간" : "Hours", tx(place.hours)],
    [ko ? "휴무일" : "Closed", tx(place.closed)],
    [ko ? "전화번호" : "Phone", place.phone],
    [ko ? "주차" : "Parking", tx(place.parking)],
    [ko ? "예약" : "Reservation", tx(place.reservation)],
    [ko ? "공식 홈페이지" : "Website", place.website],
  ];

  return (
    <article className="pb-10">
      <PlaceVisual category={place.category} locale={locale} large className="h-56 md:h-80" photo={place.photos?.[0]} alt={place.name[locale]} />

      <div className="container-page relative -mt-16">
        <div className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-ivory-200 md:p-8">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link href={`/explore/${cat.key}`} className="text-xs font-bold tracking-[0.2em] text-gold-600 hover:underline">{cat.code} · {cat.label[locale]}</Link>
            <StatusBadge status={place.status} locale={locale} />
          </div>
          <h1 className="mt-2 font-serif text-3xl text-forest-900 md:text-4xl">{place.name[locale]}</h1>
          <p className="mt-1 text-sm text-ink-600">
            {regionLabel(place.region.sido, place.region.sigungu, locale)} · {place.subcategories.map((k) => subText(place.category, k)?.[locale]).filter(Boolean).join(", ")}
          </p>
          <p className="mt-4 max-w-3xl leading-relaxed text-ink-900">{place.summary[locale]}</p>

          {place.status === "sample" && (
            <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
              {ko ? "이 장소는 화면 구성을 보여주기 위한 가상의 예시입니다. 실제로 존재하는 업소가 아니므로 지도·전화 연결을 제공하지 않습니다." : "This is a fictional sample for layout purposes. It is not a real business, so map and phone links are not provided."}
            </p>
          )}
          {place.status === "unverified" && (
            <p className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 ring-1 ring-sky-200">
              {ko ? "실존하는 명소이지만 영업시간·요금·휴무 등 세부 정보는 아직 검증되지 않았습니다. 방문 전 공식 채널에서 확인해 주세요." : "A real place, but hours, fees and closures are not yet verified. Please check official channels before visiting."}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {links ? (
              links.map((l) => (
                <a key={l.key} href={l.url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-forest-800 px-4 py-2 text-sm text-ivory-50 hover:bg-forest-700">📍 {l.label}</a>
              ))
            ) : (
              <span className="rounded-full bg-ivory-100 px-4 py-2 text-sm text-ink-400">📍 {ko ? "지도 연결 없음 (예시)" : "No map (sample)"}</span>
            )}
            {place.phone && <a href={`tel:${place.phone}`} className="rounded-full bg-white px-4 py-2 text-sm ring-1 ring-ivory-300">📞 {ko ? "전화" : "Call"}</a>}
            {place.website && <a href={place.website} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-4 py-2 text-sm ring-1 ring-ivory-300">🌐 {ko ? "홈페이지·예약" : "Website"}</a>}
            <ShareButton title={place.name[locale]} text={place.summary[locale]} ko={ko} />
            <PickButton placeId={place.id} />
            {user?.role === "admin" && (
              <Link href={`/admin/places/${place.id}`} className="rounded-full bg-forest-100 px-4 py-2 text-sm text-forest-800 ring-1 ring-forest-600/30">✎ {ko ? "관리자 편집" : "Edit"}</Link>
            )}
          </div>
        </div>

        {place.photos && place.photos.length > 1 && (
          <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
            {place.photos.slice(1).map((ph) => (
              <PlaceVisual key={ph.id} category={place.category} locale={locale} photo={ph} alt={place.name[locale]} className="h-32 w-48 shrink-0 rounded-xl" />
            ))}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200 lg:col-span-2">
            <h2 className="font-semibold text-forest-900">{ko ? "장소 정보" : "Place info"}</h2>
            <dl className="mt-4 divide-y divide-ivory-200 text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[110px_1fr] gap-3 py-2.5">
                  <dt className="text-ink-600">{k}</dt>
                  <dd className={v ? "" : "text-ink-400"}>{v ?? unknown}</dd>
                </div>
              ))}
            </dl>

            {place.status !== "sample" && (
              <div className="mt-6">
                <h3 className="mb-2 font-semibold text-forest-900">{ko ? "지도" : "Map"}</h3>
                {place.coords ? (
                  <KakaoMap points={[{ id: place.id, lat: place.coords.lat, lng: place.coords.lng, title: place.name[locale], highlight: true }]} className="h-64" />
                ) : (
                  <p className="text-sm text-ink-400">{ko ? "좌표가 아직 확인되지 않아 지도에 표시하지 않습니다. 위의 지도 검색 링크를 이용해 주세요." : "Coordinates not confirmed yet — use the map links above."}</p>
                )}
              </div>
            )}

            <h3 className="mt-6 font-semibold text-forest-900">{ko ? "추천 이유" : "Why it fits you"}</h3>
            <p className={`mt-2 text-sm leading-relaxed ${place.reason[locale] ? "" : "text-ink-400"}`}>{place.reason[locale] || (ko ? "아직 작성되지 않았습니다." : "Not written yet.")}</p>

            <h3 className="mt-6 font-semibold text-forest-900">{ko ? "정보 출처 · 최종 확인" : "Sources · Last checked"}</h3>
            <div className="mt-2 text-sm text-ink-600">
              {place.sources.length > 0 ? (
                <ul className="list-disc pl-5">
                  {place.sources.map((s) => (
                    <li key={s.label}>{s.url ? <a href={s.url} className="underline" target="_blank" rel="noopener noreferrer">{s.label}</a> : s.label}</li>
                  ))}
                </ul>
              ) : (
                <p>{ko ? "등록된 출처 없음 — 관리자 확인 후 표시됩니다." : "No sources yet — shown after admin review."}</p>
              )}
              <p className="mt-1">{ko ? "최종 확인 날짜: " : "Last checked: "}{place.verifiedAt ?? unknown}</p>
            </div>
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl bg-forest-800 p-6 text-ivory-50">
              <div className="text-xs tracking-[0.25em] text-gold-300">AI MATCH</div>
              <div className="mt-1 flex items-end gap-2">
                <span className="font-serif text-5xl">{pm.score ?? "–"}</span>
                <span className="pb-2 text-sm text-ivory-200">/ 100 · {ko ? "나의 맞춤 적합도" : "your match"}</span>
              </div>
              {pm.personalized && (
                <p className="text-xs text-ivory-300">
                  {ko ? "기본 적합도" : "Base"} {match.score ?? "–"}{" "}
                  <span className={pm.bonus >= 0 ? "text-gold-300" : "text-red-300"}>
                    {pm.bonus >= 0 ? "+" : ""}{pm.bonus} {ko ? "맞춤 보정" : "personal"}
                  </span>
                </p>
              )}
              <ul className="mt-4 space-y-2.5 text-sm">
                {match.breakdown.map((b) => (
                  <li key={b.key}>
                    <div className="flex justify-between text-xs">
                      <span>{b.label[locale]} <span className="text-ivory-300">({b.weight}%)</span></span>
                      <span>{b.value ?? (ko ? "미평가" : "n/a")}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-forest-950">
                      <div className="h-1.5 rounded-full bg-gold-400" style={{ width: `${b.value ?? 0}%` }} />
                    </div>
                  </li>
                ))}
              </ul>

              {pm.reasons.length > 0 && (
                <div className="mt-4 rounded-xl bg-forest-950/60 p-3">
                  <p className="text-[11px] font-semibold text-gold-300">{ko ? "맞춤 보정 근거 (‘맞춤형’ 입력)" : "Personal adjustment (from 'For Me')"}</p>
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {pm.reasons.map((r) => (
                      <li key={r.text.ko} className="flex justify-between gap-2">
                        <span>{r.text[locale]}</span>
                        <span className={r.delta >= 0 ? "text-gold-300" : "text-red-300"}>{r.delta >= 0 ? "+" : ""}{r.delta}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 border-t border-forest-700 pt-1.5 text-[10px] leading-relaxed text-ivory-300">
                    {ko
                      ? `보정 점수 합계 ${pm.points > 0 ? "+" : ""}${pm.points}점(최대 ±25) → 적합도 ${pm.bonus >= 0 ? "+" : ""}${pm.bonus}. 100점에 가까울수록 상승폭이 줄어듭니다.`
                      : `Adjustment points ${pm.points} (max ±25) → match ${pm.bonus >= 0 ? "+" : ""}${pm.bonus}. Gains shrink near 100.`}
                  </p>
                </div>
              )}

              <p className="mt-4 text-[11px] leading-relaxed text-ivory-300">
                {ko
                  ? `산출 기준: 기준별 가중치 × 장소 속성값의 가중 평균${pm.personalized ? "(가중치는 ‘맞춤형’ 입력으로 조정됨)" : ""}.${match.missingWeight > 0 ? ` 아직 평가되지 않은 기준(가중치 ${match.missingWeight}%)은 제외하고 재계산했습니다.` : ""} 속성값은 운영자 초기 추정치입니다.`
                  : `Weighted average of criterion weights × attributes${pm.personalized ? " (weights adjusted by your inputs)" : ""}.${match.missingWeight > 0 ? ` Unrated criteria (${match.missingWeight}%) are excluded.` : ""} Attributes are initial estimates.`}
              </p>
              <button onClick={() => setCoachOpen(true)} className="mt-2 text-xs text-gold-300 underline underline-offset-4">
                {ko ? "맞춤형으로 취향 더 알려주기" : "Refine with 'For Me'"}
              </button>
            </section>

            <section className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200">
              <div className="text-xs tracking-[0.25em] text-gold-600">VISITOR RATING</div>
              <h2 className="font-semibold text-forest-900">{ko ? "방문객 평가" : "Visitor rating"}</h2>
              {place.visitorRating ? (
                <p className="mt-2 text-sm">★ {place.visitorRating.score} ({place.visitorRating.count}) · {place.visitorRating.source.label}</p>
              ) : (
                <p className="mt-2 text-sm text-ink-600">
                  {ko ? "외부 방문객 평점은 표시하지 않습니다. 주요 지도·리뷰 서비스의 평점은 이용 약관상 저장·재표시가 제한되거나 유료라서, 출처가 허용된 데이터가 확보될 때만 출처와 함께 표시합니다. 맞춤 적합도와는 별개의 지표입니다." : "External visitor ratings are not shown: major services restrict storing/redisplaying them or charge for it. They will appear with sources only when permitted. Separate from your match."}
                </p>
              )}
            </section>
            <ReviewPanel place={place} />
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 font-serif text-2xl text-forest-900">
              {ko ? `${place.region.sigungu}에서 함께 가볼 곳` : `Nearby in ${regionLabel(place.region.sido, place.region.sigungu, locale)}`}
            </h2>
            <PlaceGrid places={related} />
          </section>
        )}
      </div>
    </article>
  );
}
