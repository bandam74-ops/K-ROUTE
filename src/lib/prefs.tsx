"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Finding } from "./analyzer";
import { adjustedProfile, deriveTaste, personalMatch, type DerivedTaste, type PersonalMatch, type TasteEntry } from "./taste";
import type { TasteProfile } from "./profile";
import type { Locale, Place, Text } from "./types";

const LOCALE_KEY = "kroute_lang";
const TASTE_KEY = "kroute_taste_v1";

type Prefs = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  tx: (t: Text | undefined) => string;
  hydrated: boolean;
  entries: TasteEntry[];
  addEntry: (text: string, findings: Finding[]) => void;
  removeEntry: (id: string) => void;
  resetTaste: () => void;
  derived: DerivedTaste;
  profile: TasteProfile;
  score: (p: Place) => PersonalMatch;
  coachOpen: boolean;
  setCoachOpen: (v: boolean) => void;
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
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장 불가(사생활 보호 모드 등) — 현재 세션에서만 유지 */
  }
}

/**
 * 언어·개인 취향 상태. 개인 취향 데이터는 이 브라우저(localStorage)에만 저장되며 서버로 전송되지 않는다.
 * 2차 개발에서 로그인 사용자는 DB(taste_profiles)와 동기화한다.
 */
export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ko");
  const [entries, setEntries] = useState<TasteEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);

  useEffect(() => {
    const l = read<Locale>(LOCALE_KEY, "ko");
    setLocaleState(l === "en" ? "en" : "ko");
    const saved = read<TasteEntry[]>(TASTE_KEY, []);
    setEntries(Array.isArray(saved) ? saved : []);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) write(TASTE_KEY, entries);
  }, [entries, hydrated]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    write(LOCALE_KEY, l);
  }, []);

  const addEntry = useCallback((text: string, findings: Finding[]) => {
    if (findings.length === 0) return;
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setEntries((prev) => [...prev, { id, at: new Date().toISOString(), text, findings }]);
  }, []);
  const removeEntry = useCallback((id: string) => setEntries((prev) => prev.filter((e) => e.id !== id)), []);
  const resetTaste = useCallback(() => setEntries([]), []);

  const derived = useMemo(() => deriveTaste(entries), [entries]);
  const profile = useMemo(() => adjustedProfile(derived), [derived]);
  const score = useCallback((p: Place) => personalMatch(p, derived, profile), [derived, profile]);
  const tx = useCallback((t: Text | undefined) => (t ? t[locale] : ""), [locale]);

  const value: Prefs = {
    locale,
    setLocale,
    tx,
    hydrated,
    entries,
    addEntry,
    removeEntry,
    resetTaste,
    derived,
    profile,
    score,
    coachOpen,
    setCoachOpen,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): Prefs {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePrefs must be used inside PrefsProvider");
  return v;
}
