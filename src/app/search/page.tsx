import type { Metadata } from "next";
import { Suspense } from "react";
import SearchView from "@/views/SearchView";

export const metadata: Metadata = { title: "통합검색" };

export default function Page() {
  return (
    <Suspense>
      <SearchView />
    </Suspense>
  );
}
