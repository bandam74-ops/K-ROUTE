import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPlaceById } from "@/server/places";
import PlaceView from "@/views/PlaceView";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getPlaceById((await params).id);
  return { title: p ? p.name.ko : "Place", description: p?.summary.ko };
}

export default async function Page({ params }: { params: Params }) {
  const { id } = await params;
  if (!(await getPlaceById(id))) notFound();
  return <PlaceView id={id} />;
}
