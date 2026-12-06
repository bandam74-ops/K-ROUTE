"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePrefs } from "@/lib/prefs";
import { createFolder, getMyFolders, togglePick } from "@/server/actions/picks";
import type { Folder } from "@/server/picks";

/** 장소를 MY PICK 폴더에 저장 (여러 폴더 동시 선택 가능) */
export default function PickButton({ placeId }: { placeId: string }) {
  const { user, locale } = usePrefs();
  const ko = locale === "ko";
  const [open, setOpen] = useState(false);
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) getMyFolders().then(setFolders).catch(() => setFolders([]));
  }, [user]);

  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!user) {
    return (
      <Link href={`/login?next=${encodeURIComponent(`/place/${placeId}`)}`} className="rounded-full bg-white px-4 py-2 text-sm ring-1 ring-ivory-300 hover:ring-gold-500">
        ♡ MY PICK <span className="text-[11px] text-ink-400">({ko ? "로그인 후 저장" : "log in to save"})</span>
      </Link>
    );
  }

  const savedIn = folders?.filter((f) => f.placeIds.includes(placeId)) ?? [];
  const run = (fn: () => Promise<Folder[]>) =>
    start(async () => {
      setError("");
      try {
        setFolders(await fn());
      } catch {
        setError(ko ? "저장하지 못했습니다. 다시 시도해 주세요." : "Could not save.");
      }
    });

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`rounded-full px-4 py-2 text-sm ring-1 transition ${savedIn.length ? "bg-gold-500 text-forest-950 ring-gold-500" : "bg-white ring-ivory-300 hover:ring-gold-500"}`}
      >
        {savedIn.length ? "♥" : "♡"} MY PICK{savedIn.length > 0 && <span className="ml-1 text-xs">· {savedIn.length}</span>}
      </button>
      {open && (
        <div className="absolute left-0 top-12 z-30 w-72 rounded-2xl bg-white p-3 shadow-2xl ring-1 ring-ivory-300">
          <p className="px-1 pb-2 text-xs font-semibold text-ink-600">{ko ? "저장할 폴더를 선택하세요" : "Choose folders"}</p>
          {folders === null ? (
            <p className="p-2 text-sm text-ink-400">…</p>
          ) : (
            <ul className="max-h-64 space-y-0.5 overflow-y-auto">
              {folders.map((f) => (
                <li key={f.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-ivory-100">
                    <input type="checkbox" className="accent-forest-700" checked={f.placeIds.includes(placeId)} disabled={pending} onChange={() => run(() => togglePick(f.id, placeId))} />
                    <span className="flex-1">{f.name}</span>
                    <span className="text-[11px] text-ink-400">{f.placeIds.length}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <form
            className="mt-2 flex gap-1 border-t border-ivory-200 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim()) {
                run(() => createFolder(newName, placeId));
                setNewName("");
              }
            }}
          >
            <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder={ko ? "새 폴더 이름" : "New folder"} className="min-w-0 flex-1 rounded-lg border border-ivory-300 px-2 py-1 text-sm outline-none focus:border-gold-500" />
            <button disabled={pending || !newName.trim()} className="rounded-lg bg-forest-800 px-3 text-sm text-ivory-50 disabled:bg-ivory-300">{ko ? "추가" : "Add"}</button>
          </form>
          {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
          <Link href="/my-pick" className="mt-2 block text-center text-xs text-forest-700 underline">{ko ? "MY PICK 전체 보기" : "Open MY PICK"}</Link>
        </div>
      )}
    </div>
  );
}
