import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { CONCEPTS, REGION_CHOICES, conceptFinding, regionFinding, type Finding } from "@/lib/analyzer";
import type { Place } from "@/lib/types";
import { q } from "./db";

/**
 * Claude API 연동 (3차). ANTHROPIC_API_KEY 가 서버 환경변수에 있을 때만 동작한다.
 *
 * 원칙
 * - 취향 해석: AI는 K-ROUTE 취향 사전의 개념 id·방향만 고른다. 가중치 효과는 사전이 결정하며,
 *   사용자 원문에 없는 인용(quote)은 버린다. 결과는 사용자가 확인한 것만 저장된다.
 * - 정보 확인: 웹 검색으로 찾은 값 중 실제 검색 결과에 나온 출처 URL이 붙은 값만 제안하고,
 *   관리자가 항목별로 선택해야 반영된다. 자동으로 '검증됨'이 되지 않는다.
 */

const MODEL = "claude-opus-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;
function ai(): Anthropic {
  if (!aiConfigured()) throw new Error("ANTHROPIC_API_KEY 설정 필요");
  client ??= new Anthropic();
  return client;
}

/** 사용자별 하루 사용 횟수 제한 (비용 보호). 한도 초과 시 false */
export async function consumeAi(userId: string, kind: string, limit: number): Promise<boolean> {
  const rows = await q<{ count: number }>(
    `insert into ai_usage(user_id, day, kind, count) values ($1, (now() at time zone 'Asia/Seoul')::date, $2, 1)
     on conflict (user_id, day, kind) do update set count = ai_usage.count + 1 returning count`,
    [userId, kind],
  );
  return rows[0].count <= limit;
}

// ── 취향 해석
const TASTE_SYSTEM = `당신은 한국 여행 추천 서비스 K-ROUTE의 취향 해석기입니다.
사용자가 자유롭게 쓴 문장에서 여행 취향을 찾아, 아래 '개념 목록'과 '지역 목록'에 있는 항목으로만 표시합니다.

규칙
- 사용자가 실제로 말한 것만 고릅니다. 추측하거나 일반론으로 확장하지 않습니다.
- polarity: 좋아하거나 원하면 "like", 싫어하거나 피하고 싶으면 "avoid". "시끄럽지 않은 곳"처럼 부정된 표현은 그 개념을 피하는 것입니다.
- strong: "정말, 제일, 무조건, 너무 싫어"처럼 강하게 표현했을 때만 true.
- quote: 그 판단의 근거가 된 사용자 원문 구절을 글자 그대로 복사합니다 (수정·요약 금지).
- 목록에 맞는 개념이 없는 취향 표현은 unmatched 에 원문 그대로 넣습니다.
- 지역: 시·도만 언급되면 sigungu 는 빈 문자열입니다.

개념 목록 (id: 이름)
${CONCEPTS.map((c) => `${c.id}: ${c.label}`).join("\n")}`;

const TASTE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["concepts", "regions", "unmatched"],
  properties: {
    concepts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "polarity", "strong", "quote"],
        properties: {
          id: { type: "string", enum: CONCEPTS.map((c) => c.id) },
          polarity: { type: "string", enum: ["like", "avoid"] },
          strong: { type: "boolean" },
          quote: { type: "string" },
        },
      },
    },
    regions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["sido", "sigungu", "polarity", "strong", "quote"],
        properties: {
          sido: { type: "string", enum: [...new Set(REGION_CHOICES.map((r) => r.sido))] },
          sigungu: { type: "string" },
          polarity: { type: "string", enum: ["like", "avoid"] },
          strong: { type: "boolean" },
          quote: { type: "string" },
        },
      },
    },
    unmatched: { type: "array", items: { type: "string" } },
  },
} as const;

type TasteOut = {
  concepts: { id: string; polarity: "like" | "avoid"; strong: boolean; quote: string }[];
  regions: { sido: string; sigungu: string; polarity: "like" | "avoid"; strong: boolean; quote: string }[];
  unmatched: string[];
};

const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

export async function interpretTaste(text: string): Promise<{ findings: Finding[]; unmatched: string[]; dropped: number }> {
  const res = await ai().beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: TASTE_SCHEMA as unknown as Record<string, unknown> } },
    system: [{ type: "text", text: TASTE_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: text }],
  });
  if (res.stop_reason === "refusal") throw new Error("AI가 이 입력의 해석을 거절했습니다.");
  if (res.stop_reason === "max_tokens") throw new Error("AI 응답이 잘렸습니다.");
  const raw = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const out = JSON.parse(raw) as TasteOut;

  const src = squash(text);
  const quoted = (quote: string) => quote.trim().length > 0 && src.includes(squash(quote));
  const findings: Finding[] = [];
  let dropped = 0;
  const seen = new Set<string>();
  for (const c of out.concepts ?? []) {
    const f = quoted(c.quote) ? conceptFinding(c.id, c.polarity === "avoid", Boolean(c.strong), c.quote) : null;
    if (!f || seen.has(f.id)) {
      if (!f) dropped++;
      continue;
    }
    seen.add(f.id);
    findings.push(f);
  }
  for (const r of out.regions ?? []) {
    const f = quoted(r.quote) ? regionFinding(r.sido, r.sigungu || undefined, r.polarity === "avoid", Boolean(r.strong), r.quote) : null;
    if (!f || seen.has(f.id)) {
      if (!f) dropped++;
      continue;
    }
    seen.add(f.id);
    findings.push(f);
  }
  const unmatched = (out.unmatched ?? []).filter((u) => typeof u === "string" && quoted(u)).slice(0, 10);
  return { findings, unmatched, dropped };
}

// ── 장소 최신 정보 확인 (웹 검색)
export const CHECK_FIELDS = ["address", "phone", "hours", "closed", "website", "price", "menu", "parking", "reservation"] as const;
export type CheckField = (typeof CHECK_FIELDS)[number];

export type FactProposal = { field: CheckField; value: string; sourceUrl: string; sourceTitle: string; note: string };
export type FactCheckResult = {
  status: "operating" | "closed" | "unknown";
  summary: string;
  proposals: FactProposal[];
  /** 출처 URL이 실제 검색 결과에 없어 버린 항목 수 */
  dropped: number;
  searched: { url: string; title: string }[];
};

function normUrl(u: string): string {
  try {
    const x = new URL(u);
    x.hash = "";
    return `${x.host}${x.pathname.replace(/\/$/, "")}${x.search}`.toLowerCase();
  } catch {
    return "";
  }
}

export async function factCheckPlace(place: Place): Promise<FactCheckResult> {
  const known = {
    이름: place.name.ko,
    지역: `${place.region.sido} ${place.region.sigungu}`,
    주소: place.address ?? "",
    전화: place.phone ?? "",
    영업시간: place.hours?.ko ?? "",
    휴무일: place.closed?.ko ?? "",
    홈페이지: place.website ?? "",
  };
  const prompt = `다음 한국 장소의 최신 정보를 웹 검색으로 확인해 주세요. 공식 홈페이지, 지자체·관광공사, 지도 서비스 등 신뢰할 수 있는 출처를 우선합니다.

현재 K-ROUTE에 저장된 정보:
${JSON.stringify(known, null, 2)}

규칙
- 검색 결과 페이지에 실제로 적혀 있는 값만 보고합니다. 추측·일반화·기억에 의존한 값은 넣지 않습니다.
- 각 값에는 그 값이 적힌 페이지의 URL(sourceUrl)과 제목을 붙입니다.
- 동명의 다른 장소와 혼동하지 않도록 지역·주소를 대조하고, 확신할 수 없으면 해당 항목을 빼고 note에 이유를 적습니다.
- status: 현재 운영 중이 확인되면 "operating", 폐업·휴업이 확인되면 "closed", 판단할 수 없으면 "unknown".
- field 는 ${CHECK_FIELDS.join(", ")} 중 하나입니다. 값은 한국어로 짧게 씁니다.

검색을 마친 뒤 마지막에 아래 형식의 JSON 하나만 <result> 태그 안에 출력합니다.
<result>{"status":"operating|closed|unknown","summary":"한두 문장 요약","proposals":[{"field":"phone","value":"041-000-0000","sourceUrl":"https://...","sourceTitle":"...","note":""}]}</result>`;

  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt }];
  const searched = new Map<string, { url: string; title: string }>();
  let finalText = "";

  for (let turn = 0; turn < 4; turn++) {
    const msg = await ai()
      .beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: [FALLBACK_BETA],
        fallbacks: "default",
        output_config: { effort: "medium" },
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 6, user_location: { type: "approximate", country: "KR", timezone: "Asia/Seoul" } }],
        messages,
      })
      .finalMessage();

    for (const b of msg.content) {
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
        for (const r of b.content) if (r.type === "web_search_result") searched.set(normUrl(r.url), { url: r.url, title: r.title });
      }
      if (b.type === "text") finalText += b.text;
    }
    if (msg.stop_reason === "refusal") throw new Error("AI가 이 요청을 거절했습니다.");
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }

  const m = finalText.match(/<result>([\s\S]*?)<\/result>/);
  if (!m) throw new Error("AI 응답에서 결과를 찾지 못했습니다. 다시 시도해 주세요.");
  const parsed = JSON.parse(m[1]) as { status?: string; summary?: string; proposals?: Partial<FactProposal>[] };

  const proposals: FactProposal[] = [];
  let dropped = 0;
  for (const p of parsed.proposals ?? []) {
    const field = p.field as CheckField;
    const value = typeof p.value === "string" ? p.value.trim().slice(0, 300) : "";
    const hit = typeof p.sourceUrl === "string" ? searched.get(normUrl(p.sourceUrl)) : undefined;
    if (!CHECK_FIELDS.includes(field) || !value || !hit) {
      dropped++;
      continue;
    }
    proposals.push({ field, value, sourceUrl: hit.url, sourceTitle: (p.sourceTitle || hit.title || "").slice(0, 200), note: (p.note ?? "").slice(0, 300) });
  }
  const status = parsed.status === "operating" || parsed.status === "closed" ? parsed.status : "unknown";
  return { status, summary: (parsed.summary ?? "").slice(0, 500), proposals, dropped, searched: [...searched.values()].slice(0, 20) };
}
