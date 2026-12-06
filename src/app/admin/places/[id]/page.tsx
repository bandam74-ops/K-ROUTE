import Link from "next/link";
import { notFound } from "next/navigation";
import PhotoManager from "@/components/admin/PhotoManager";
import PlaceForm from "@/components/admin/PlaceForm";
import { getPlaceById } from "@/server/places";

export const metadata = { title: "장소 편집" };

export default async function EditPlace({ params }: { params: Promise<{ id: string }> }) {
  const place = await getPlaceById((await params).id);
  if (!place) notFound();
  return (
    <div className="space-y-5">
      <div className="flex gap-4 text-sm">
        <Link href="/admin/places" className="text-ink-600 underline">← 장소 목록</Link>
        <Link href={`/place/${place.id}`} className="text-forest-700 underline">공개 화면 보기</Link>
      </div>
      <h1 className="font-serif text-3xl text-forest-900">{place.name.ko} <span className="text-base text-ink-400">{place.id}</span></h1>
      <PhotoManager placeId={place.id} photos={place.photos ?? []} />
      <PlaceForm key={place.id} initial={place} />
    </div>
  );
}
