"use client";

import { useState } from "react";
import type { Finding } from "@/lib/analyzer";
import { getCategory } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";
import { DEFAULT_PROFILE } from "@/lib/profile";
import type { CategoryKey } from "@/lib/types";

/** MY STYLE: 기준별 가중치 직접 조정 → '직접 조정' 취향 기록 1건으로 저장 (삭제하면 되돌아감) */
export default function WeightEditor({ category, onClose }: { category: CategoryKey; onClose: () => void }) {
  const { profile, derived, locale, addEntry } = usePrefs();
  const ko = locale === "ko";
  const now = profile[category].criteria;
  const [w, setW] = useState<Record<string, number>>(Object.fromEntries(now.map((c) => [c.key, c.weight])));
  const sum = Object.values(w).reduce((a, b) => a + b, 0);

  function save() {
    // 최소 5%, 합계 100%로 정규화
    const raw = now.map((c) => Math.max(5, w[c.key] ?? 0));
    const total = raw.reduce((a, b) => a + b, 0);
    const desired = raw.map((x) => Math.round((x / total) * 100));
    desired[desired.indexOf(Math.max(...desired))] += 100 - desired.reduce((a, b) => a + b, 0);
    const base = DEFAULT_PROFILE[category].criteria;
    const effects = base
      .map((c, i) => ({ kind: "criterion" as const, category, criterion: c.key, delta: Math.round((desired[i] - (c.weight + (derived.weightDelta[category][c.key] ?? 0))) * 10) / 10 }))
      .filter((e) => e.delta !== 0);
    if (effects.length === 0) return onClose();
    const cat = getCategory(category)!;
    const summary = base.map((c, i) => `${c.label.ko} ${desired[i]}%`).join(" · ");
    const summaryEn = base.map((c, i) => `${c.label.en} ${desired[i]}%`).join(" · ");
    const finding: Finding = {
      id: `manual:${category}`,
      label: { ko: `${cat.label.ko} 가중치 직접 조정`, en: `${cat.label.en} weights set manually` },
      positive: true,
      strong: false,
      matched: summary,
      explain: { ko: summary, en: summaryEn },
      topics: [category],
      effects,
    };
    addEntry(`[직접 조정] ${cat.label.ko} — ${summary}`, [finding]);
    onClose();
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl bg-ivory-50 p-4">
      {now.map((c) => (
        <label key={c.key} className="block text-xs">
          <span className="flex justify-between"><span>{c.label[locale]}</span><strong>{w[c.key]}%</strong></span>
          <input type="range" min={5} max={90} step={5} value={w[c.key]} onChange={(e) => setW({ ...w, [c.key]: Number(e.target.value) })} className="w-full accent-forest-700" />
        </label>
      ))}
      <p className="text-[11px] text-ink-400">{ko ? `합계 ${sum}% → 저장 시 비율을 유지한 채 100%로 맞춥니다 (기준별 최소 5%).` : `Total ${sum}% → normalized to 100% on save (min 5% each).`}</p>
      <div className="flex gap-2">
        <button onClick={save} className="rounded-full bg-forest-800 px-4 py-1.5 text-xs font-semibold text-ivory-50">{ko ? "이 가중치로 저장" : "Save weights"}</button>
        <button onClick={onClose} className="text-xs text-ink-600 underline">{ko ? "취소" : "Cancel"}</button>
      </div>
    </div>
  );
}
