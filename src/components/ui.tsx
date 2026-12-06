import Link from "next/link";
import { getCategory } from "@/lib/categories";
import type { CategoryKey, DataStatus, Locale, PhotoMeta } from "@/lib/types";

const STATUS: Record<DataStatus, { ko: string; en: string; cls: string; tip: { ko: string; en: string } }> = {
  sample: {
    ko: "예시 데이터",
    en: "Sample data",
    cls: "bg-amber-100 text-amber-900 ring-amber-300",
    tip: { ko: "화면 구성을 위한 가상의 장소입니다", en: "Fictional place for layout" },
  },
  unverified: {
    ko: "세부정보 미검증",
    en: "Details unverified",
    cls: "bg-sky-50 text-sky-900 ring-sky-200",
    tip: { ko: "실존 명소 · 영업시간/요금은 미확인", en: "Real place · hours/fees not yet confirmed" },
  },
  verified: {
    ko: "검증됨",
    en: "Verified",
    cls: "bg-emerald-50 text-emerald-900 ring-emerald-300",
    tip: { ko: "출처·확인 날짜가 있는 정보", en: "Has source and check date" },
  },
};

export function StatusBadge({ status, locale }: { status: DataStatus; locale: Locale }) {
  const s = STATUS[status];
  return (
    <span title={s.tip[locale]} className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${s.cls}`}>
      {s[locale]}
    </span>
  );
}

/**
 * 사진 영역. 사용 권한이 확인된 이미지가 없으므로 카테고리별 그라데이션 + 아이콘으로 대체한다.
 * 3차에서 한국관광공사 TourAPI(공공누리) 이미지 또는 관리자 업로드 이미지로 교체된다.
 */
export function PlaceVisual({
  category,
  locale,
  className = "",
  large = false,
  photo,
  alt,
}: {
  category: CategoryKey;
  locale: Locale;
  className?: string;
  large?: boolean;
  photo?: PhotoMeta;
  alt?: string;
}) {
  const cat = getCategory(category)!;
  if (photo) {
    return (
      <div className={`relative overflow-hidden bg-forest-900 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/photos/${photo.id}`} alt={alt ?? cat.label[locale]} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        {(photo.credit || photo.license) && (
          <span className="absolute bottom-1.5 right-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white/90">
            {[photo.credit, photo.license].filter(Boolean).join(" · ")}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${cat.gradient} ${className}`} role="img" aria-label={cat.label[locale]}>
      <svg className="absolute inset-x-0 bottom-0 w-full opacity-30" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden>
        <path d="M0 120 L0 70 L60 35 L110 65 L170 20 L240 70 L300 40 L400 85 L400 120 Z" fill="#fff" />
        <path d="M0 120 L0 95 L80 70 L150 92 L230 62 L320 90 L400 75 L400 120 Z" fill="#000" opacity=".25" />
      </svg>
      <span className={`absolute left-4 top-3 ${large ? "text-5xl" : "text-3xl"} drop-shadow`}>{cat.icon}</span>
      <span className="absolute right-3 bottom-2 text-[10px] text-white/80">{locale === "ko" ? "사진 준비 중" : "Photo coming"}</span>
    </div>
  );
}

export function MatchPill({ match, locale }: { match: { score: number | null; bonus?: number; personalized?: boolean }; locale: Locale }) {
  if (match.score === null)
    return <span className="text-xs text-ink-400">{locale === "ko" ? "적합도 산출 전" : "No match yet"}</span>;
  return (
    <span className="inline-flex items-baseline gap-1 rounded-full bg-forest-800 px-2.5 py-1 text-ivory-50" title={locale === "ko" ? "나의 취향 적합도 (방문객 평점 아님)" : "Your taste match (not a visitor rating)"}>
      <span className="text-[10px] tracking-wider text-gold-300">MATCH</span>
      <span className="text-sm font-bold">{match.score}</span>
      {match.personalized && match.bonus ? (
        <span className={`text-[10px] ${match.bonus > 0 ? "text-gold-300" : "text-red-300"}`}>{match.bonus > 0 ? "▲" : "▼"}{Math.abs(match.bonus)}</span>
      ) : null}
    </span>
  );
}

export function PlannedNotice({ phase, title, children, locale }: { phase: number; title: string; children: React.ReactNode; locale: Locale }) {
  return (
    <div className="rounded-2xl border border-dashed border-gold-500/60 bg-ivory-50 p-6">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[11px] font-bold text-white">
          {locale === "ko" ? `${phase}차 개발 예정` : `Phase ${phase}`}
        </span>
        <h2 className="font-semibold">{title}</h2>
      </div>
      <div className="mt-3 text-sm text-ink-600 space-y-2">{children}</div>
      <Link href="/about" className="mt-4 inline-block text-sm text-forest-700 underline underline-offset-4">
        {locale === "ko" ? "전체 개발 현황 보기" : "See build status"}
      </Link>
    </div>
  );
}

export function SectionTitle({ code, title, sub }: { code: string; title: string; sub?: string }) {
  return (
    <div className="mb-6">
      <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">{code}</div>
      <h2 className="mt-1 font-serif text-2xl md:text-3xl text-forest-900">{title}</h2>
      {sub && <p className="mt-1 text-sm text-ink-600">{sub}</p>}
    </div>
  );
}
