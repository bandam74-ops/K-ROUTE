"use server";

import { revalidatePath } from "next/cache";
import { CATEGORIES } from "@/lib/categories";
import { requireAdmin } from "../auth";
import { importBackup } from "../backup";
import { q } from "../db";
import { listSubcategories } from "../places";
import { ValidationError, validatePlace } from "../validate";

export type ActionResult = { ok: true; message?: string; id?: string } | { ok: false; error: string };

const fail = (e: unknown): ActionResult => {
  if (e instanceof ValidationError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "처리 중 오류가 발생했습니다." };
};

function refreshPublic(id?: string) {
  revalidatePath("/", "layout");
  if (id) revalidatePath(`/place/${id}`);
}

// ── 장소
export async function savePlace(input: unknown, originalId: string | null): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const subs = new Set((await listSubcategories()).map((s) => `${s.category}:${s.key}`));
    const p = validatePlace(input, subs);
    if (originalId) p.id = originalId; // ID는 생성 후 변경하지 않음 (공유 링크·MY PICK 유지)
    const json = JSON.stringify(p);
    if (originalId) {
      const r = await q(
        `update places set status=$2, category=$3, sido=$4, sigungu=$5, subcategories=$6::text[], data=$7::jsonb, verified_at=$8, updated_at=now()
          where id=$1 returning 1`,
        [p.id, p.status, p.category, p.region.sido, p.region.sigungu, p.subcategories, json, p.verifiedAt],
      );
      if (!r.length) return { ok: false, error: "장소를 찾을 수 없습니다." };
    } else {
      const dup = await q(`select 1 from places where id = $1`, [p.id]);
      if (dup.length) return { ok: false, error: `ID ‘${p.id}’가 이미 사용 중입니다. 다른 ID를 입력해 주세요.` };
      await q(
        `insert into places(id, status, category, sido, sigungu, subcategories, data, verified_at, created_by)
         values ($1,$2,$3,$4,$5,$6::text[],$7::jsonb,$8,$9)`,
        [p.id, p.status, p.category, p.region.sido, p.region.sigungu, p.subcategories, json, p.verifiedAt, admin.id],
      );
    }
    refreshPublic(p.id);
    return { ok: true, id: p.id, message: "저장했습니다." };
  } catch (e) {
    return fail(e);
  }
}

export async function deletePlace(id: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    await q(`delete from places where id = $1`, [id]);
    refreshPublic();
    return { ok: true, message: "삭제했습니다." };
  } catch (e) {
    return fail(e);
  }
}

// ── 사진 (사용 권한 정보 필수)
const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO = 4 * 1024 * 1024;

export async function uploadPhoto(form: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const placeId = String(form.get("placeId") ?? "");
    const file = form.get("file");
    const license = String(form.get("license") ?? "").trim().slice(0, 100);
    const credit = String(form.get("credit") ?? "").trim().slice(0, 200);
    const sourceUrl = String(form.get("sourceUrl") ?? "").trim().slice(0, 500);
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "사진 파일을 선택해 주세요." };
    if (!MIMES.has(file.type)) return { ok: false, error: "JPG·PNG·WEBP 파일만 올릴 수 있습니다." };
    if (file.size > MAX_PHOTO) return { ok: false, error: "사진은 4MB 이하여야 합니다." };
    if (!license) return { ok: false, error: "사용 권한(라이선스)을 선택해 주세요." };
    if (!(await q(`select 1 from places where id = $1`, [placeId])).length) return { ok: false, error: "장소를 찾을 수 없습니다." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    // 확장자가 아닌 실제 파일 시그니처로 형식 확인
    const sig = bytes.subarray(0, 12);
    const isJpg = sig[0] === 0xff && sig[1] === 0xd8;
    const isPng = sig[0] === 0x89 && sig[1] === 0x50 && sig[2] === 0x4e && sig[3] === 0x47;
    const isWebp = String.fromCharCode(...sig.subarray(0, 4)) === "RIFF" && String.fromCharCode(...sig.subarray(8, 12)) === "WEBP";
    if (!isJpg && !isPng && !isWebp) return { ok: false, error: "이미지 파일이 아닙니다." };
    const count = await q<{ c: number }>(`select count(*)::int as c from place_photos where place_id = $1`, [placeId]);
    await q(
      `insert into place_photos(place_id, mime, bytes, license, credit, source_url, sort) values ($1,$2,$3,$4,$5,$6,$7)`,
      [placeId, isJpg ? "image/jpeg" : isPng ? "image/png" : "image/webp", bytes, license, credit, sourceUrl, count[0].c],
    );
    refreshPublic(placeId);
    return { ok: true, message: "사진을 등록했습니다." };
  } catch (e) {
    return fail(e);
  }
}

export async function deletePhoto(photoId: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const r = await q<{ place_id: string }>(`delete from place_photos where id = $1 returning place_id`, [photoId]);
    refreshPublic(r[0]?.place_id);
    return { ok: true, message: "사진을 삭제했습니다." };
  } catch (e) {
    return fail(e);
  }
}

// ── 세부 카테고리
export async function saveSubcategory(input: { category: string; key: string; ko: string; en: string; sort: number; isNew: boolean }): Promise<ActionResult> {
  try {
    await requireAdmin();
    const category = String(input.category);
    const key = String(input.key).trim().toLowerCase();
    const ko = String(input.ko).trim().slice(0, 40);
    const en = String(input.en).trim().slice(0, 60) || ko;
    if (!CATEGORIES.some((c) => c.key === category)) return { ok: false, error: "메인 카테고리가 올바르지 않습니다." };
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(key)) return { ok: false, error: "키는 영문 소문자·숫자·하이픈만 사용할 수 있습니다." };
    if (!ko) return { ok: false, error: "한국어 이름을 입력해 주세요." };
    if (input.isNew) {
      const dup = await q(`select 1 from subcategories where category = $1 and key = $2`, [category, key]);
      if (dup.length) return { ok: false, error: "이미 있는 키입니다." };
      await q(`insert into subcategories(category, key, label_ko, label_en, sort) values ($1,$2,$3,$4,$5)`, [category, key, ko, en, Number(input.sort) || 0]);
    } else {
      await q(`update subcategories set label_ko=$3, label_en=$4, sort=$5 where category=$1 and key=$2`, [category, key, ko, en, Number(input.sort) || 0]);
    }
    refreshPublic();
    return { ok: true, message: "저장했습니다." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteSubcategory(category: string, key: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const used = await q<{ c: number }>(`select count(*)::int as c from places where category = $1 and $2 = any(subcategories)`, [category, key]);
    if (used[0].c > 0) return { ok: false, error: `이 세부 카테고리를 사용하는 장소가 ${used[0].c}곳 있어 삭제할 수 없습니다.` };
    await q(`delete from subcategories where category = $1 and key = $2`, [category, key]);
    refreshPublic();
    return { ok: true, message: "삭제했습니다." };
  } catch (e) {
    return fail(e);
  }
}

// ── 사용자
export async function setUserRole(userId: string, role: "user" | "admin"): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    if (userId === admin.id) return { ok: false, error: "자기 자신의 권한은 변경할 수 없습니다." };
    if (role !== "user" && role !== "admin") return { ok: false, error: "잘못된 권한입니다." };
    await q(`update users set role = $1 where id = $2`, [role, userId]);
    revalidatePath("/admin/users");
    return { ok: true, message: "변경했습니다." };
  } catch (e) {
    return fail(e);
  }
}

// ── 백업 복구
export async function restoreBackup(form: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "백업 파일을 선택해 주세요." };
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      return { ok: false, error: "JSON 파일을 읽을 수 없습니다." };
    }
    const r = await importBackup(data, admin.id);
    refreshPublic();
    return { ok: true, message: `복구 완료: 장소 ${r.places}곳 · 사진 ${r.photos}장 · 세부 카테고리 ${r.subcategories}개` };
  } catch (e) {
    return fail(e);
  }
}
