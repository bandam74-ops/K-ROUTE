"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROUTE_THEMES } from "@/lib/categories";
import { usePrefs } from "@/lib/prefs";
import { logout } from "@/server/actions/auth";

export default function Header() {
  const { locale, setLocale, categories, user } = usePrefs();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null); // desktop mega menu
  const [mobile, setMobile] = useState(false);
  const [q, setQ] = useState("");
  const ko = locale === "ko";

  useEffect(() => {
    setMobile(false);
    setOpen(null);
  }, [pathname]);

  function switchLocale() {
    setLocale(ko ? "en" : "ko");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  const menus = [
    ...categories.map((c) => ({
      key: c.key,
      code: c.code,
      label: c.label[locale],
      href: `/explore/${c.key}`,
      subs: c.subcategories.map((s) => ({ label: s.label[locale], href: `/explore/${c.key}?sub=${s.key}` })),
    })),
    {
      key: "route",
      code: "AI ROUTE",
      label: ko ? "추천 코스" : "AI Route",
      href: "/route",
      subs: ROUTE_THEMES.map((s) => ({ label: s.label[locale], href: `/route?theme=${s.key}` })),
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-forest-800/95 text-ivory-100 backdrop-blur" onMouseLeave={() => setOpen(null)}>
      <div className="container-page flex h-16 items-center gap-4">
        <Link href="/" className="font-serif text-2xl font-bold tracking-wide text-ivory-50 shrink-0" aria-label="K-ROUTE home">
          K<span className="text-gold-400">-</span>ROUTE
        </Link>

        <nav className="hidden lg:flex items-center gap-1 ml-4" aria-label="Main">
          {menus.map((m) => (
            <Link
              key={m.key}
              href={m.href}
              onMouseEnter={() => setOpen(m.key)}
              onFocus={() => setOpen(m.key)}
              className={`whitespace-nowrap px-2.5 py-2 rounded-md text-sm transition-colors hover:bg-forest-700 ${
                pathname.startsWith(m.href) ? "text-gold-300" : ""
              }`}
            >
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-gold-400">{m.code}</span>
              <span className="block font-medium leading-tight">{m.label}</span>
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link href="/search" aria-label={ko ? "통합검색" : "Search"} className="hidden lg:block xl:hidden rounded-full px-2 py-1 text-gold-300 hover:bg-forest-700">⌕</Link>
          <form onSubmit={submit} className="hidden xl:flex items-center rounded-full bg-forest-900/70 ring-1 ring-forest-600 focus-within:ring-gold-500">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={ko ? "통합검색" : "Search"}
              aria-label={ko ? "통합검색" : "Search"}
              className="w-36 bg-transparent px-4 py-1.5 text-sm placeholder:text-ivory-300/60 outline-none"
            />
            <button className="pr-3 text-gold-300" aria-label="search">⌕</button>
          </form>
          <Link href="/my-pick" className="hidden sm:block whitespace-nowrap px-2 py-1 text-xs font-semibold tracking-wider hover:text-gold-300">MY PICK</Link>
          <Link href="/my-style" className="hidden sm:block whitespace-nowrap px-2 py-1 text-xs font-semibold tracking-wider hover:text-gold-300">MY STYLE</Link>
          {user ? (
            <div className="hidden sm:flex items-center gap-1">
              {user.role === "admin" && (
                <Link href="/admin" className="rounded-full bg-gold-500 px-2.5 py-1 text-xs font-bold text-forest-950 hover:bg-gold-400">ADMIN</Link>
              )}
              <span className="hidden max-w-24 truncate px-1 text-xs text-ivory-200 2xl:inline" title={user.email ?? ""}>{user.name}</span>
              <form action={logout}>
                <button title={user.name} className="whitespace-nowrap rounded-full border border-gold-500/70 px-3 py-1 text-xs hover:bg-gold-500 hover:text-forest-900">{ko ? "로그아웃" : "Log out"}</button>
              </form>
            </div>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="hidden sm:block rounded-full border border-gold-500/70 px-3 py-1 text-xs hover:bg-gold-500 hover:text-forest-900">
              {ko ? "로그인" : "Log in"}
            </Link>
          )}
          <button onClick={switchLocale} className="rounded-full px-2 py-1 text-xs font-semibold text-gold-300 hover:bg-forest-700" aria-label="Switch language">
            {ko ? "EN" : "한국어"}
          </button>
          <button
            className="lg:hidden ml-1 rounded-md p-2 hover:bg-forest-700"
            onClick={() => setMobile((v) => !v)}
            aria-expanded={mobile}
            aria-label="Menu"
          >
            <span className="block h-0.5 w-5 bg-ivory-100 mb-1" />
            <span className="block h-0.5 w-5 bg-ivory-100 mb-1" />
            <span className="block h-0.5 w-5 bg-ivory-100" />
          </button>
        </div>
      </div>

      {/* Desktop mega menu */}
      {open && (
        <div className="hidden lg:block absolute inset-x-0 top-16 border-t border-forest-700 bg-forest-900 shadow-xl">
          {menus
            .filter((m) => m.key === open)
            .map((m) => (
              <div key={m.key} className="container-page py-5 flex gap-8">
                <div className="w-44 shrink-0">
                  <div className="text-xs tracking-[0.2em] text-gold-400">{m.code}</div>
                  <div className="font-serif text-xl">{m.label}</div>
                  <Link href={m.href} className="mt-2 inline-block text-xs text-gold-300 underline-offset-4 hover:underline">
                    {ko ? "전체 보기 →" : "View all →"}
                  </Link>
                </div>
                <ul className="grid grid-cols-4 gap-x-6 gap-y-2 text-sm">
                  {m.subs.map((s) => (
                    <li key={s.href}>
                      <Link href={s.href} className="text-ivory-200 hover:text-gold-300">{s.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}

      {/* Mobile drawer */}
      {mobile && (
        <div className="lg:hidden border-t border-forest-700 bg-forest-900 max-h-[calc(100dvh-4rem)] overflow-y-auto">
          <div className="container-page py-4 space-y-4">
            <form onSubmit={submit} className="flex rounded-full bg-forest-800 ring-1 ring-forest-600">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={ko ? "통합검색" : "Search"}
                className="flex-1 bg-transparent px-4 py-2 text-sm outline-none placeholder:text-ivory-300/60"
              />
              <button className="px-4 text-gold-300 text-sm">{ko ? "검색" : "Go"}</button>
            </form>
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold tracking-wider sm:hidden">
              <Link href="/my-pick" className="rounded-md bg-forest-800 py-2">MY PICK</Link>
              <Link href="/my-style" className="rounded-md bg-forest-800 py-2">MY STYLE</Link>
              {user ? (
                <form action={logout} className="contents">
                  <button className="rounded-md bg-forest-800 py-2">{ko ? "로그아웃" : "Log out"}</button>
                </form>
              ) : (
                <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="rounded-md bg-forest-800 py-2">{ko ? "로그인" : "Log in"}</Link>
              )}
            </div>
            {user?.role === "admin" && (
              <Link href="/admin" className="block rounded-md bg-gold-500 py-2 text-center text-xs font-bold text-forest-950 sm:hidden">ADMIN</Link>
            )}
            {menus.map((m) => (
              <details key={m.key} className="group border-b border-forest-700 pb-2">
                <summary className="flex cursor-pointer list-none items-center justify-between py-2">
                  <span>
                    <span className="mr-2 text-[10px] tracking-[0.18em] text-gold-400">{m.code}</span>
                    {m.label}
                  </span>
                  <span className="text-gold-400 transition-transform group-open:rotate-45">+</span>
                </summary>
                <ul className="grid grid-cols-2 gap-2 pb-2 pl-1 text-sm text-ivory-200">
                  <li><Link href={m.href} className="text-gold-300">{ko ? "전체 보기" : "View all"}</Link></li>
                  {m.subs.map((s) => (
                    <li key={s.href}><Link href={s.href}>{s.label}</Link></li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
