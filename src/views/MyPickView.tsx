"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { PlaceGrid } from "@/components/PlaceCard";
import { usePrefs } from "@/lib/prefs";
import { rankPlaces } from "@/lib/repository";
import { createFolder, deleteFolder, renameFolder, togglePick } from "@/server/actions/picks";
import type { Folder } from "@/server/picks";

export default function MyPickView({ initialFolders }: { initialFolders: Folder[] | null }) {
  const { locale, places, score, reviews } = usePrefs();
  const ko = locale === "ko";
  const [folders, setFolders] = useState<Folder[] | null>(initialFolders);
  const [activeId, setActiveId] = useState<string | null>(initialFolders?.[0]?.id ?? null);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const active = folders?.find((f) => f.id === activeId) ?? folders?.[0];
  const items = useMemo(() => {
    if (!active) return [];
    const byId = new Map(places.map((p) => [p.id, p]));
    return rankPlaces(active.placeIds.map((id) => byId.get(id)).filter((p) => p !== undefined), score);
  }, [active, places, score]);

  if (!folders) {
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">MY PICK</div>
        <h1 className="font-serif text-3xl text-forest-900">{ko ? "나의 장소 저장" : "My saved places"}</h1>
        <p className="mt-3 text-ink-600">{ko ? "로그인하면 마음에 드는 장소를 폴더별로 저장하고 어느 기기에서나 볼 수 있습니다." : "Log in to save places into folders, on any device."}</p>
        <Link href="/login?next=%2Fmy-pick" className="mt-6 inline-block rounded-full bg-forest-800 px-6 py-3 font-semibold text-ivory-50">{ko ? "로그인 / 회원가입" : "Log in / Sign up"}</Link>
      </div>
    );
  }

  const run = (fn: () => Promise<Folder[]>, after?: (f: Folder[]) => void) =>
    start(async () => {
      setError("");
      try {
        const f = await fn();
        setFolders(f);
        after?.(f);
      } catch {
        setError(ko ? "처리하지 못했습니다. 다시 시도해 주세요." : "Something went wrong.");
      }
    });

  return (
    <div className="container-page space-y-6 py-10">
      <div>
        <div className="text-xs font-semibold tracking-[0.25em] text-gold-600">MY PICK</div>
        <h1 className="font-serif text-3xl text-forest-900 md:text-4xl">{ko ? "나의 장소 저장" : "My saved places"}</h1>
        <p className="mt-1 text-sm text-ink-600">{ko ? "장소 상세 화면의 ♡ MY PICK 버튼으로 저장합니다. 폴더 안 장소는 나의 맞춤 적합도 순으로 보입니다." : "Save from any place page. Items are sorted by your match."}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {folders.map((f) => (
          <button
            key={f.id}
            onClick={() => setActiveId(f.id)}
            className={`rounded-full px-4 py-2 text-sm ring-1 transition ${active?.id === f.id ? "bg-forest-800 text-ivory-50 ring-forest-800" : "bg-white ring-ivory-300 hover:ring-gold-500"}`}
          >
            📁 {f.name} <span className="ml-1 opacity-70">{f.placeIds.length}</span>
          </button>
        ))}
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (newName.trim()) run(() => createFolder(newName), (f) => setActiveId(f[f.length - 1]?.id ?? null));
            setNewName("");
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder={ko ? "+ 새 폴더" : "+ New folder"} className="w-32 rounded-full border border-ivory-300 bg-white px-3 py-2 text-sm outline-none focus:border-gold-500" />
          {newName.trim() && <button disabled={pending} className="rounded-full bg-gold-500 px-3 text-sm font-semibold text-forest-950">{ko ? "만들기" : "Create"}</button>}
        </form>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}

      {active && (
        <section className="rounded-3xl bg-ivory-50 p-5 ring-1 ring-ivory-200 md:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {editing === active.id ? (
              <form
                className="flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => renameFolder(active.id, editName));
                  setEditing(null);
                }}
              >
                <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={40} className="rounded-lg border border-ivory-300 px-2 py-1" />
                <button className="rounded-lg bg-forest-800 px-3 text-sm text-ivory-50">{ko ? "저장" : "Save"}</button>
              </form>
            ) : (
              <h2 className="font-serif text-2xl text-forest-900">{active.name}</h2>
            )}
            <span className="text-sm text-ink-400">{active.placeIds.length}{ko ? "곳" : " places"}</span>
            <div className="ml-auto flex gap-3 text-xs">
              <button onClick={() => { setEditing(active.id); setEditName(active.name); }} className="text-ink-600 underline">{ko ? "이름 변경" : "Rename"}</button>
              {active.kind === "custom" && (
                <button
                  onClick={() => confirm(ko ? `‘${active.name}’ 폴더를 삭제할까요? (장소 정보는 삭제되지 않습니다)` : "Delete this folder?") && run(() => deleteFolder(active.id), (f) => setActiveId(f[0]?.id ?? null))}
                  className="text-red-700 underline"
                >
                  {ko ? "폴더 삭제" : "Delete folder"}
                </button>
              )}
              <span className="cursor-not-allowed text-ink-400" title={ko ? "4차 개발(AI ROUTE)에서 사용 가능" : "Phase 4"}>🧭 {ko ? "이 폴더로 코스 만들기 (4차)" : "Build route (phase 4)"}</span>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center text-sm text-ink-600 ring-1 ring-ivory-200">
              {ko ? "아직 저장한 장소가 없습니다. " : "No places yet. "}
              <Link href="/explore/eat" className="text-forest-700 underline">{ko ? "장소 둘러보기" : "Explore"}</Link>
            </div>
          ) : (
            <>
              <PlaceGrid places={items} />
              <ul className="mt-4 flex flex-wrap gap-2 text-xs">
                {items.map((p) => (
                  <li key={p.id}>
                    <button disabled={pending} onClick={() => run(() => togglePick(active.id, p.id))} className="rounded-full bg-white px-3 py-1 text-ink-600 ring-1 ring-ivory-300 hover:text-red-700">
                      ✕ {p.name[locale]} {ko ? "빼기" : "remove"}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <section className="rounded-2xl bg-white p-6 ring-1 ring-ivory-200">
        <div className="text-xs tracking-[0.25em] text-gold-600">MY REVIEW</div>
        <h2 className="font-semibold text-forest-900">{ko ? "나의 방문 후기" : "My reviews"} <span className="text-sm font-normal text-ink-400">· {reviews.length}</span></h2>
        <p className="text-xs text-ink-400">{ko ? "본인만 볼 수 있으며 공개 평점에 합산되지 않습니다." : "Private — not added to any public rating."}</p>
        {reviews.length === 0 ? (
          <p className="mt-3 text-sm text-ink-600">{ko ? "장소 상세 화면에서 ‘다녀왔어요’를 눌러 후기를 남겨 보세요." : "Use “I visited” on a place page."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-ivory-200 text-sm">
            {reviews.map((r) => {
              const p = places.find((x) => x.id === r.placeId);
              return (
                <li key={r.placeId} className="py-2.5">
                  <Link href={`/place/${r.placeId}`} className="font-semibold text-forest-900 hover:underline">{p ? p.name[locale] : r.placeId}</Link>
                  <span className="ml-2 text-gold-500">{"★".repeat(r.rating)}</span><span className="text-ivory-300">{"★".repeat(5 - r.rating)}</span>
                  {r.visitedOn && <span className="ml-2 text-xs text-ink-400">{r.visitedOn}</span>}
                  {r.note && <p className="mt-0.5 line-clamp-2 text-xs text-ink-600">{r.note}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
