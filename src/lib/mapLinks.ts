import type { Place } from "./types";

export type MapLink = { key: "naver" | "kakao" | "google"; label: string; url: string };

/**
 * 지도 서비스 검색 링크 (API 키 불필요한 공개 검색 URL).
 * 좌표가 확보되면(3차) 장소 ID 기반 딥링크로 교체한다.
 * 예시(sample) 데이터는 실존 장소가 아니므로 링크를 만들지 않는다.
 */
export function mapLinks(place: Place): MapLink[] | null {
  if (place.status === "sample") return null;
  const query = `${place.region.sigungu} ${place.name.ko}`;
  const q = encodeURIComponent(query);
  return [
    { key: "naver", label: "네이버지도", url: `https://map.naver.com/p/search/${q}` },
    { key: "kakao", label: "카카오맵", url: `https://map.kakao.com/?q=${q}` },
    { key: "google", label: "Google Maps", url: `https://www.google.com/maps/search/?api=1&query=${q}` },
  ];
}
