import CategoryManager from "@/components/admin/CategoryManager";
import { q } from "@/server/db";
import { listSubcategories } from "@/server/places";

export const metadata = { title: "세부 카테고리" };

export default async function AdminCategories() {
  const [subs, usage] = await Promise.all([
    listSubcategories(),
    q<{ category: string; key: string; n: number }>(`select category, unnest(subcategories) as key, count(*)::int as n from places group by 1, 2`),
  ]);
  const used = Object.fromEntries(usage.map((u) => [`${u.category}:${u.key}`, u.n]));
  return (
    <div className="space-y-5">
      <h1 className="font-serif text-3xl text-forest-900">세부 카테고리</h1>
      <p className="text-sm text-ink-600">메인 메뉴(먹거리·쉴거리·즐길거리·볼거리·머물거리)는 고정이며, 그 아래 세부 카테고리를 추가·수정할 수 있습니다. 변경 내용은 상단 메뉴와 탐색 필터에 바로 반영됩니다.</p>
      <CategoryManager subs={subs} used={used} />
    </div>
  );
}
