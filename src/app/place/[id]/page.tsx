import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ALL_PLACE_IDS, getPlace } from "@/lib/repository";
import PlaceView from "@/views/PlaceView";

type Params = Promise<{ id: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_PLACE_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = getPlace((await params).id);
  return { title: p ? p.name.ko : "Place", description: p?.summary.ko };
}

export default async function Page({ params }: { params: Params }) {
  const { id } = await params;
  if (!getPlace(id)) notFound();
  return <PlaceView id={id} />;
}
