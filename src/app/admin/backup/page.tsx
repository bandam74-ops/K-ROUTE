import RestoreForm from "@/components/admin/RestoreForm";

export const metadata = { title: "백업 · 복구" };

export default function AdminBackup() {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl text-forest-900">백업 · 복구</h1>
      <section className="rounded-2xl bg-white p-5 ring-1 ring-ivory-200">
        <h2 className="font-semibold text-forest-900">백업 파일 내려받기</h2>
        <p className="mt-1 text-sm text-ink-600">장소 · 세부 카테고리 · 사진을 JSON 파일 하나로 저장합니다. 사용자 계정·개인 취향·MY PICK은 개인정보이므로 포함하지 않으며, 운영 데이터베이스(Neon·Supabase)의 자동 백업으로 보호됩니다.</p>
        <a href="/api/admin/backup" className="mt-3 inline-block rounded-full bg-forest-800 px-5 py-2 text-sm font-semibold text-ivory-50">⬇ 백업 내려받기</a>
      </section>
      <RestoreForm />
    </div>
  );
}
