import { createHash } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import PlaceCheckPanel from "@/components/admin/PlaceCheckPanel";
import PhotoManager from "@/components/admin/PhotoManager";
import PlaceForm from "@/components/admin/PlaceForm";
import { aiConfigured } from "@/server/ai";
import { getPlaceById } from "@/server/places";
import { providerConfigured } from "@/server/providers";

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
      {place.status !== "sample" && (
        <PlaceCheckPanel
          placeId={place.id}
          aiEnabled={aiConfigured()}
          searchEnabled={providerConfigured("kakao") || providerConfigured("tourapi") || providerConfigured("naver")}
          hasCoords={Boolean(place.coords)}
          current={{ address: place.address ?? "", phone: place.phone ?? "", website: place.website ?? "", hours: place.hours?.ko ?? "", closed: place.closed?.ko ?? "", price: place.price?.ko ?? "", menu: place.menu?.ko ?? "", parking: place.parking?.ko ?? "", reservation: place.reservation?.ko ?? "" }}
        />
      )}
      <PhotoManager placeId={place.id} photos={place.photos ?? []} />
      {/* 정보 확인·좌표 반영 후 폼이 이전 값으로 덮어쓰지 않도록 데이터가 바뀌면 폼을 새로 만든다 */}
      <PlaceForm key={createHash("sha1").update(JSON.stringify(place)).digest("hex")} initial={place} />
    </div>
  );
}
