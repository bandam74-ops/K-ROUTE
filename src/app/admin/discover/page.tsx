import DiscoverPanel from "@/components/admin/DiscoverPanel";
import { aiConfigured } from "@/server/ai";
import { listCandidates } from "@/server/discovery";
import { listPlaces } from "@/server/places";
import { PROVIDER_INFO, providerConfigured, type ProviderKey } from "@/server/providers";

export const metadata = { title: "장소 발굴" };

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (["new", "approved", "rejected", "merged", "all"] as const).find((s) => s === sp.status) ?? "new";
  const [candidates, places] = await Promise.all([listCandidates(status), listPlaces()]);
  const providers = (Object.keys(PROVIDER_INFO) as ProviderKey[]).map((k) => ({ key: k, label: PROVIDER_INFO[k].label, env: PROVIDER_INFO[k].env, configured: providerConfigured(k) }));
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-3xl text-forest-900">장소 발굴</h1>
        <p className="mt-1 text-sm text-ink-600">
          공식 API(한국관광공사·카카오·네이버) 검색 결과를 <strong>후보</strong>로 모으고, 관리자가 확인한 것만 <strong>미확인 장소</strong>로 등록합니다.
          검색 결과에 있는 사실(이름·주소·좌표·전화·출처)만 옮기며, 소개 문구·취향 속성값은 직접 작성합니다.
        </p>
      </div>
      <DiscoverPanel
        providers={providers}
        aiEnabled={aiConfigured()}
        status={status}
        candidates={candidates}
        places={places.filter((p) => p.status !== "sample").map((p) => ({ id: p.id, name: p.name.ko, sigungu: p.region.sigungu }))}
      />
    </div>
  );
}
