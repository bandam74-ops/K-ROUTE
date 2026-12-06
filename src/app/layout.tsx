import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR, Playfair_Display } from "next/font/google";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import TasteCoach from "@/components/TasteCoach";
import { PrefsProvider } from "@/lib/prefs";
import { listTasteEntries } from "@/server/taste";
import { getCurrentUser } from "@/server/auth";
import { listPlaces, listSubcategories } from "@/server/places";
import "./globals.css";

const noto = Noto_Sans_KR({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-noto" });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-playfair" });

export const metadata: Metadata = {
  title: { default: "K-ROUTE · Discover Korea, Enjoy Life.", template: "%s · K-ROUTE" },
  description: "나의 취향으로 발견하는 대한민국 — 개인 맞춤형 AI 여행 큐레이션 플랫폼",
};

export const viewport: Viewport = { themeColor: "#1f3d2b" };

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, subcategories, places] = await Promise.all([getCurrentUser(), listSubcategories(), listPlaces()]);
  const serverEntries = user ? await listTasteEntries(user.id) : null;
  return (
    <html lang="ko" className={`${noto.variable} ${playfair.variable}`}>
      <body className="min-h-dvh flex flex-col antialiased">
        <PrefsProvider user={user} serverEntries={serverEntries} subcategories={subcategories} places={places}>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <TasteCoach />
        </PrefsProvider>
      </body>
    </html>
  );
}
