"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefs } from "@/lib/prefs";

export type MapPoint = { id: string; lat: number; lng: number; title: string; highlight?: boolean };

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    kakao?: any;
  }
}

let loader: Promise<any> | null = null;
function loadKakao(key: string): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.kakao?.maps?.LatLng) return Promise.resolve(window.kakao);
  loader ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    s.async = true;
    s.onload = () => (window.kakao?.maps ? window.kakao.maps.load(() => resolve(window.kakao)) : reject(new Error("kakao sdk")));
    s.onerror = () => {
      loader = null;
      reject(new Error("load failed"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

/**
 * 카카오 지도 (3차). KAKAO_JS_KEY 가 없으면 지도를 그리지 않고 '설정 필요'를 표시한다.
 * 좌표가 확인된 장소만 표시한다 (예시 장소·좌표 미확인 장소는 지도에 나오지 않음).
 */
export default function KakaoMap({ points, onSelect, className = "h-72" }: { points: MapPoint[]; onSelect?: (id: string) => void; className?: string }) {
  const { kakaoJsKey, locale } = usePrefs();
  const ko = locale === "ko";
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const key = points.map((p) => `${p.id}:${p.lat}:${p.lng}:${p.highlight ? 1 : 0}`).join("|");

  useEffect(() => {
    if (!kakaoJsKey || points.length === 0 || !box.current) return;
    let cancelled = false;
    loadKakao(kakaoJsKey)
      .then((kakao) => {
        if (cancelled || !box.current) return;
        box.current.innerHTML = "";
        const center = new kakao.maps.LatLng(points[0].lat, points[0].lng);
        const map = new kakao.maps.Map(box.current, { center, level: 6 });
        map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
        const bounds = new kakao.maps.LatLngBounds();
        for (const p of points) {
          const pos = new kakao.maps.LatLng(p.lat, p.lng);
          bounds.extend(pos);
          const marker = new kakao.maps.Marker({ position: pos, map, title: p.title, zIndex: p.highlight ? 2 : 1 });
          if (onSelect) kakao.maps.event.addListener(marker, "click", () => onSelect(p.id));
        }
        if (points.length > 1) map.setBounds(bounds);
        setError("");
      })
      .catch(() => !cancelled && setError(ko ? "지도를 불러오지 못했습니다. 카카오 개발자 콘솔에 이 사이트 도메인이 등록되었는지 확인해 주세요." : "Map failed to load (check the domain registered in Kakao Developers)."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kakaoJsKey, key]);

  if (!kakaoJsKey) {
    return (
      <div className={`flex items-center justify-center rounded-2xl bg-ivory-100 p-4 text-center text-xs text-ink-400 ring-1 ring-ivory-200 ${className}`}>
        {ko ? "지도 표시: 설정 필요 (카카오 지도 JavaScript 키 — KAKAO_JS_KEY)" : "Map: setup required (KAKAO_JS_KEY)"}
      </div>
    );
  }
  if (points.length === 0) {
    return (
      <div className={`flex items-center justify-center rounded-2xl bg-ivory-100 p-4 text-center text-xs text-ink-400 ring-1 ring-ivory-200 ${className}`}>
        {ko ? "좌표가 확인된 장소가 없습니다. (예시·좌표 미확인 장소는 지도에 표시하지 않습니다)" : "No places with confirmed coordinates."}
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <div ref={box} className={`overflow-hidden rounded-2xl bg-ivory-100 ring-1 ring-ivory-200 ${className}`} role="region" aria-label={ko ? "지도" : "Map"} />
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
