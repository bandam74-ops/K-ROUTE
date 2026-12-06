import type { Metadata } from "next";
import { Suspense } from "react";
import RouteView from "@/views/RouteView";

export const metadata: Metadata = { title: "AI ROUTE · 추천 코스" };

export default function Page() {
  return (
    <Suspense>
      <RouteView />
    </Suspense>
  );
}
