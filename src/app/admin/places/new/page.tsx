import Link from "next/link";
import PlaceForm from "@/components/admin/PlaceForm";

export const metadata = { title: "새 장소 등록" };

export default function NewPlace() {
  return (
    <div className="space-y-5">
      <Link href="/admin/places" className="text-sm text-ink-600 underline">← 장소 목록</Link>
      <h1 className="font-serif text-3xl text-forest-900">새 장소 등록</h1>
      <p className="text-sm text-ink-600">사진은 등록 후 편집 화면에서 올릴 수 있습니다.</p>
      <PlaceForm initial={null} />
    </div>
  );
}
