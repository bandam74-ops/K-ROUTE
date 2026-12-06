import type { Text } from "./types";

export type Sido = { key: string; label: Text; sigungu: { key: string; label: Text }[] };

const g = (key: string, en: string) => ({ key, label: { ko: key, en } });

/**
 * 전국 17개 시·도. 시·군·구 목록은 데이터 확장 순서(천안·아산 → 태안·서산 → 충청권 → 전국)에 맞춰
 * 우선 충청남도부터 채우고, 이후 단계에서 행정표준코드 기반으로 전체를 적재한다.
 */
export const REGIONS: Sido[] = [
  { key: "서울", label: { ko: "서울", en: "Seoul" }, sigungu: [] },
  { key: "부산", label: { ko: "부산", en: "Busan" }, sigungu: [] },
  { key: "대구", label: { ko: "대구", en: "Daegu" }, sigungu: [] },
  { key: "인천", label: { ko: "인천", en: "Incheon" }, sigungu: [] },
  { key: "광주", label: { ko: "광주", en: "Gwangju" }, sigungu: [] },
  { key: "대전", label: { ko: "대전", en: "Daejeon" }, sigungu: [] },
  { key: "울산", label: { ko: "울산", en: "Ulsan" }, sigungu: [] },
  { key: "세종", label: { ko: "세종", en: "Sejong" }, sigungu: [] },
  { key: "경기", label: { ko: "경기", en: "Gyeonggi" }, sigungu: [] },
  { key: "강원", label: { ko: "강원", en: "Gangwon" }, sigungu: [] },
  { key: "충북", label: { ko: "충북", en: "Chungbuk" }, sigungu: [] },
  {
    key: "충남",
    label: { ko: "충남", en: "Chungnam" },
    sigungu: [
      g("천안시", "Cheonan"),
      g("아산시", "Asan"),
      g("태안군", "Taean"),
      g("서산시", "Seosan"),
      g("당진시", "Dangjin"),
      g("공주시", "Gongju"),
      g("보령시", "Boryeong"),
      g("논산시", "Nonsan"),
      g("계룡시", "Gyeryong"),
      g("홍성군", "Hongseong"),
      g("예산군", "Yesan"),
      g("부여군", "Buyeo"),
      g("서천군", "Seocheon"),
      g("청양군", "Cheongyang"),
      g("금산군", "Geumsan"),
    ],
  },
  { key: "전북", label: { ko: "전북", en: "Jeonbuk" }, sigungu: [] },
  { key: "전남", label: { ko: "전남", en: "Jeonnam" }, sigungu: [] },
  { key: "경북", label: { ko: "경북", en: "Gyeongbuk" }, sigungu: [] },
  { key: "경남", label: { ko: "경남", en: "Gyeongnam" }, sigungu: [] },
  { key: "제주", label: { ko: "제주", en: "Jeju" }, sigungu: [] },
];

export function regionLabel(sido: string, sigungu: string, locale: "ko" | "en"): string {
  const s = REGIONS.find((r) => r.key === sido);
  const gg = s?.sigungu.find((x) => x.key === sigungu);
  if (locale === "en") return [gg?.label.en ?? sigungu, s?.label.en ?? sido].join(", ");
  return `${sido} ${sigungu}`;
}
