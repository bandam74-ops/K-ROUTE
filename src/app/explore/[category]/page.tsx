import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CATEGORIES, getCategory } from "@/lib/categories";
import ExploreView from "@/views/ExploreView";

type Params = Promise<{ category: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.key }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const cat = getCategory((await params).category);
  return { title: cat ? `${cat.code} · ${cat.label.ko}` : "Explore" };
}

export default async function Page({ params }: { params: Params }) {
  const cat = getCategory((await params).category);
  if (!cat) notFound();
  return (
    <Suspense>
      <ExploreView categoryKey={cat.key} />
    </Suspense>
  );
}
