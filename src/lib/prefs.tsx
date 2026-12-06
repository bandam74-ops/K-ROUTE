"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deleteTasteEntry, resetTasteEntries, saveTasteEntries } from "@/server/actions/taste";
import type { Finding } from "./analyzer";
import { CATEGORIES, type Category } from "./categories";
import type { TasteProfile } from "./profile";
import type { Review } from "./review";
import { adjustedProfile, deriveTaste, personalMatch, type DerivedTaste, type PersonalMatch, type TasteEntry } from "./taste";
import type { CategoryKey, Locale, Place, SessionUser, SubcategoryRow, Text } from "./types";

const LOCALE_KEY = "kroute_lang";
const TASTE_KEY = "kroute_taste_v1";

type Prefs = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  tx: (t: Text | undefined) => string;
  hydrated: boolean;
  user: SessionUser | null;
  /** 전체 장소 (DB) */
  places: Place[];
  /** 메인 카테고리(고정) + 세부 카테고리(DB) */
  categories: Category[];
  getCat: (key: string) => Category | undefined;
  subText: (cat: CategoryKey, key: string) => Text | undefined;
  entries: TasteEntry[];
  addEntry: (text: string, findings: Finding[]) => void;
  removeEntry: (id: string) => void;
  resetTaste: () => void;
  /** 계정 동기화 상태 */
  syncState: "local" | "synced" | "saving" | "error";
  derived: DerivedTaste;
  profile: TasteProfile;
  score: (p: Place) => PersonalMatch;
  coachOpen: boolean;
  setCoachOpen: (v: boolean) => void;
  /** 내 방문 후기 (로그인 시, 본인만) */
  reviews: Review[];
  setReviews: (r: Review[]) => void;
  /** 서버에 AI(Claude) 키가 설정되어 있는지 */
  aiEnabled: boolean;
  /** 카카오 지도 JavaScript 키 (공개 키, 등록 도메인에서만 동작) */
  kakaoJsKey: string;
};

const Ctx = createContext<Prefs | null>(null);

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장 불가(사생활 보호 모드 등) — 현재 세션에서만 유지 */
  }
}

/**
 * 언어·사용자·개인 취향 상태.
 * - 비로그인: 취향 기록은 이 브라우저(localStorage)에만 저장
 * - 로그인: 계정(DB)에 저장되어 어느 기기에서나 동일. 로그인 직전 브라우저에 있던 기록은 계정으로 옮기고 브라우저에서는 지운다.
 */
export function PrefsProvider({
  children,
  user,
  serverEntries,
  subcategories,
  places,
  reviews: serverReviews,
  aiEnabled,
  kakaoJsKey,
}: {
  children: React.ReactNode;
  places: Place[];
  user: SessionUser | null;
  serverEntries: TasteEntry[] | null;
  subcategories: SubcategoryRow[];
  reviews: Review[];
  aiEnabled: boolean;
  kakaoJsKey: string;
}) {
  const [locale, setLocaleState] = useState<Locale>("ko");
  const [entries, setEntries] = useState<TasteEntry[]>(serverEntries ?? []);
  const [hydrated, setHydrated] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [reviews, setReviews] = useState<Review[]>(serverReviews);
  useEffect(() => setReviews(serverReviews), [serverReviews]);
  const [syncState, setSyncState] = useState<Prefs["syncState"]>(user ? "synced" : "local");
  const userId = user?.id ?? null;
  const lastUser = useRef<string | null | undefined>(undefined);

  // 최초 로드 및 로그인/로그아웃 전환 처리
  useEffect(() => {
    if (lastUser.current === userId) return;
    lastUser.current = userId;
    const l = read<Locale>(LOCALE_KEY, "ko");
    setLocaleState(l === "en" ? "en" : "ko");
    if (userId) {
      setEntries(serverEntries ?? []);
      setSyncState("synced");
      const local = read<TasteEntry[]>(TASTE_KEY, []);
      if (Array.isArray(local) && local.length > 0) {
        setSyncState("saving");
        saveTasteEntries(local)
          .then((all) => {
            if (all) {
              setEntries(all);
              write(TASTE_KEY, null);
            }
            setSyncState("synced");
          })
          .catch(() => setSyncState("error"));
      }
    } else {
      const saved = read<TasteEntry[]>(TASTE_KEY, []);
      setEntries(Array.isArray(saved) ? saved : []);
      setSyncState("local");
    }
    setHydrated(true);
  }, [userId, serverEntries]);

  // 비로그인 상태에서만 브라우저에 저장
  useEffect(() => {
    if (hydrated && !userId) write(TASTE_KEY, entries);
  }, [entries, hydrated, userId]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    write(LOCALE_KEY, l);
  }, []);

  const remote = useCallback(
    (p: Promise<unknown>) => {
      if (!userId) return;
      setSyncState("saving");
      p.then(() => setSyncState("synced")).catch(() => setSyncState("error"));
    },
    [userId],
  );

  const addEntry = useCallback(
    (text: string, findings: Finding[]) => {
      if (findings.length === 0) return;
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const entry: TasteEntry = { id, at: new Date().toISOString(), text, findings };
      setEntries((prev) => [...prev, entry]);
      remote(saveTasteEntries([entry]));
    },
    [remote],
  );
  const removeEntry = useCallback(
    (id: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      remote(deleteTasteEntry(id));
    },
    [remote],
  );
  const resetTaste = useCallback(() => {
    setEntries([]);
    remote(resetTasteEntries());
  }, [remote]);

  const categories = useMemo<Category[]>(
    () =>
      CATEGORIES.map((c) => {
        const subs = subcategories.filter((s) => s.category === c.key);
        return { ...c, subcategories: subs.length ? subs.map((s) => ({ key: s.key, label: s.label })) : c.subcategories };
      }),
    [subcategories],
  );
  const getCat = useCallback((key: string) => categories.find((c) => c.key === key), [categories]);
  const subText = useCallback(
    (cat: CategoryKey, key: string) => categories.find((c) => c.key === cat)?.subcategories.find((s) => s.key === key)?.label,
    [categories],
  );

  const derived = useMemo(() => deriveTaste(entries), [entries]);
  const profile = useMemo(() => adjustedProfile(derived), [derived]);
  const score = useCallback((p: Place) => personalMatch(p, derived, profile, subText), [derived, profile, subText]);
  const tx = useCallback((t: Text | undefined) => (t ? t[locale] : ""), [locale]);

  const value: Prefs = {
    locale,
    setLocale,
    tx,
    hydrated,
    user,
    places,
    categories,
    getCat,
    subText,
    entries,
    addEntry,
    removeEntry,
    resetTaste,
    syncState,
    derived,
    profile,
    score,
    coachOpen,
    setCoachOpen,
    reviews,
    setReviews,
    aiEnabled,
    kakaoJsKey,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): Prefs {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePrefs must be used inside PrefsProvider");
  return v;
}
