import "server-only";
import { CATEGORIES } from "@/lib/categories";
import { PLACES } from "@/lib/data/places";
import type { Db } from "./db";

/**
 * 스키마 버전 관리. 새 변경은 MIGRATIONS 끝에 추가한다 (기존 항목 수정 금지).
 */
const MIGRATIONS: string[] = [
  /* 1: 기본 스키마 */ `
  create table if not exists users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    name text not null default '',
    password_hash text,
    role text not null default 'user' check (role in ('user','admin')),
    created_at timestamptz not null default now()
  );
  create table if not exists oauth_accounts (
    provider text not null,
    provider_user_id text not null,
    user_id uuid not null references users(id) on delete cascade,
    primary key (provider, provider_user_id)
  );
  create table if not exists sessions (
    id text primary key,                 -- 세션 토큰의 SHA-256 (토큰 원문은 저장하지 않음)
    user_id uuid not null references users(id) on delete cascade,
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
  );
  create index if not exists sessions_user_idx on sessions(user_id);

  create table if not exists subcategories (
    category text not null,
    key text not null,
    label_ko text not null,
    label_en text not null,
    sort int not null default 0,
    primary key (category, key)
  );

  create table if not exists places (
    id text primary key,
    status text not null check (status in ('sample','unverified','verified')),
    category text not null,
    sido text not null,
    sigungu text not null,
    subcategories text[] not null default '{}',
    data jsonb not null,                 -- 이름·요약·추천이유·영업정보·속성값·출처 등 (lib/types.ts Place)
    verified_at date,
    created_by uuid references users(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create index if not exists places_category_idx on places(category);
  create index if not exists places_region_idx on places(sido, sigungu);

  create table if not exists place_photos (
    id uuid primary key default gen_random_uuid(),
    place_id text not null references places(id) on delete cascade,
    mime text not null,
    bytes bytea not null,
    license text not null,
    credit text not null default '',
    source_url text not null default '',
    sort int not null default 0,
    created_at timestamptz not null default now()
  );
  create index if not exists place_photos_place_idx on place_photos(place_id);

  create table if not exists pick_folders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    name text not null,
    kind text not null default 'custom',
    sort int not null default 0,
    created_at timestamptz not null default now()
  );
  create index if not exists pick_folders_user_idx on pick_folders(user_id);
  create table if not exists picks (
    folder_id uuid not null references pick_folders(id) on delete cascade,
    place_id text not null references places(id) on delete cascade,
    memo text not null default '',
    created_at timestamptz not null default now(),
    primary key (folder_id, place_id)
  );

  create table if not exists taste_entries (
    user_id uuid not null references users(id) on delete cascade,
    id text not null,
    at timestamptz not null,
    text text not null,
    findings jsonb not null,
    primary key (user_id, id)
  );
  `,
  /* 2: 3차 — 장소 발굴 후보, 방문 후기, AI 사용량 */ `
  create table if not exists discovery_candidates (
    id uuid primary key default gen_random_uuid(),
    source text not null,                -- tourapi | kakao | naver
    external_id text not null,
    query text not null default '',
    category text,
    name text not null,
    address text not null default '',
    sido text not null default '',
    sigungu text not null default '',
    lat double precision,
    lng double precision,
    phone text not null default '',
    url text not null default '',
    source_category text not null default '',
    image_url text not null default '',
    image_license text not null default '',
    status text not null default 'new' check (status in ('new','approved','rejected','merged')),
    place_id text references places(id) on delete set null,
    fetched_at timestamptz not null default now(),
    unique (source, external_id)
  );
  create index if not exists discovery_status_idx on discovery_candidates(status, fetched_at);

  create table if not exists reviews (
    user_id uuid not null references users(id) on delete cascade,
    place_id text not null references places(id) on delete cascade,
    rating int not null check (rating between 1 and 5),
    criteria jsonb not null default '{}',
    note text not null default '',
    revisit boolean not null default false,
    visited_on date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (user_id, place_id)
  );

  create table if not exists ai_usage (
    user_id uuid not null references users(id) on delete cascade,
    day date not null,
    kind text not null,
    count int not null default 0,
    primary key (user_id, day, kind)
  );
  `,
];

export async function migrate(d: Db) {
  await d.query(`create table if not exists meta (key text primary key, value text not null)`);
  const rows = await d.query<{ value: string }>(`select value from meta where key = 'schema_version'`);
  let version = rows[0] ? Number(rows[0].value) : 0;

  for (let i = version; i < MIGRATIONS.length; i++) {
    await d.tx(async (tq) => {
      for (const stmt of MIGRATIONS[i].split(";").map((s) => s.trim()).filter(Boolean)) await tq(stmt);
      await tq(
        `insert into meta(key, value) values ('schema_version', $1) on conflict (key) do update set value = excluded.value`,
        [String(i + 1)],
      );
    });
    version = i + 1;
  }

  const seeded = await d.query(`select 1 from meta where key = 'seeded'`);
  if (seeded.length === 0) await seed(d);
}

/** 최초 1회: 1차 개발의 세부 카테고리와 초기 장소 데이터를 DB에 적재 */
async function seed(d: Db) {
  await d.tx(async (tq) => {
    for (const c of CATEGORIES) {
      let i = 0;
      for (const s of c.subcategories) {
        await tq(
          `insert into subcategories(category, key, label_ko, label_en, sort) values ($1,$2,$3,$4,$5) on conflict do nothing`,
          [c.key, s.key, s.label.ko, s.label.en, i++],
        );
      }
    }
    for (const p of PLACES) {
      await tq(
        `insert into places(id, status, category, sido, sigungu, subcategories, data, verified_at)
         values ($1,$2,$3,$4,$5,$6::text[],$7::jsonb,$8) on conflict do nothing`,
        [p.id, p.status, p.category, p.region.sido, p.region.sigungu, p.subcategories, JSON.stringify(p), p.verifiedAt],
      );
    }
    await tq(`insert into meta(key, value) values ('seeded', now()::text)`);
  });
}
