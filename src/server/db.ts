import "server-only";
import { migrate } from "./schema";

/**
 * 데이터베이스 연결.
 * - DATABASE_URL 이 있으면 PostgreSQL(Neon·Supabase 등)에 연결 (운영)
 * - 없으면 내장 PostgreSQL(PGlite, .data/pglite)을 사용 (로컬 개발·시험 — 설치 불필요)
 * 두 경우 모두 같은 SQL을 사용한다.
 */

export type Params = unknown[];
export type Query = <T = Record<string, unknown>>(text: string, params?: Params) => Promise<T[]>;
export type Db = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T>; kind: "postgres" | "pglite" };

type PgliteLike = {
  query: (t: string, p?: unknown[]) => Promise<{ rows: unknown[] }>;
  transaction: <T>(fn: (tx: { query: (t: string, p?: unknown[]) => Promise<{ rows: unknown[] }> }) => Promise<T>) => Promise<T>;
};

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const postgres = (await import("postgres")).default;
    // prepare:false → Supabase/Neon 연결 풀러(pgbouncer)와 호환
    const sql = postgres(url, { max: 5, prepare: false, idle_timeout: 20, onnotice: () => {} });
    const norm = (p: Params = []) => p.map((v) => (v instanceof Uint8Array && !Buffer.isBuffer(v) ? Buffer.from(v) : v)) as never[];
    const query: Query = async (t, p) => (await sql.unsafe(t, norm(p))) as never;
    return {
      kind: "postgres",
      query,
      tx: (fn) => sql.begin((tx) => fn(async (t, p) => (await tx.unsafe(t, norm(p))) as never)) as never,
    };
  }
  if (process.env.VERCEL) {
    throw new Error("운영 환경에는 DATABASE_URL 환경변수가 필요합니다 (Neon 또는 Supabase PostgreSQL 연결 문자열).");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || ".data/pglite";
  const { mkdirSync } = await import("node:fs");
  const { dirname } = await import("node:path");
  mkdirSync(dirname(dir), { recursive: true });
  const pg = (await PGlite.create(dir)) as unknown as PgliteLike;
  const query: Query = async (t, p) => (await pg.query(t, p)).rows as never;
  return {
    kind: "pglite",
    query,
    tx: (fn) => pg.transaction((tx) => fn(async (t, p) => (await tx.query(t, p)).rows as never)),
  };
}

const g = globalThis as unknown as { __krouteDb?: Promise<Db> };

/** 연결 + 스키마 준비(최초 1회) */
export function db(): Promise<Db> {
  if (!g.__krouteDb) {
    g.__krouteDb = (async () => {
      const d = await connect();
      await migrate(d);
      return d;
    })().catch((e) => {
      g.__krouteDb = undefined;
      throw e;
    });
  }
  return g.__krouteDb;
}

export async function q<T = Record<string, unknown>>(text: string, params?: Params): Promise<T[]> {
  return (await db()).query<T>(text, params);
}
