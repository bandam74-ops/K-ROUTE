"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { q } from "../db";
import { listFolders, ownsFolder, type Folder } from "../picks";

export async function getMyFolders(): Promise<Folder[]> {
  const u = await requireUser();
  return listFolders(u.id);
}

export async function togglePick(folderId: string, placeId: string): Promise<Folder[]> {
  const u = await requireUser();
  if (!(await ownsFolder(u.id, folderId))) throw new Error("folder");
  const removed = await q(`delete from picks where folder_id = $1 and place_id = $2 returning 1`, [folderId, placeId]);
  if (removed.length === 0) {
    const exists = await q(`select 1 from places where id = $1`, [placeId]);
    if (!exists.length) throw new Error("place");
    await q(`insert into picks(folder_id, place_id) values ($1,$2) on conflict do nothing`, [folderId, placeId]);
  }
  revalidatePath("/my-pick");
  return listFolders(u.id);
}

export async function createFolder(name: string, placeId?: string): Promise<Folder[]> {
  const u = await requireUser();
  const n = name.trim().slice(0, 40);
  if (!n) throw new Error("name");
  const count = await q<{ c: number }>(`select count(*)::int as c from pick_folders where user_id = $1`, [u.id]);
  if (count[0].c >= 50) throw new Error("too many folders");
  const rows = await q<{ id: string }>(
    `insert into pick_folders(user_id, name, kind, sort) values ($1,$2,'custom',$3) returning id::text`,
    [u.id, n, count[0].c],
  );
  if (placeId && (await q(`select 1 from places where id = $1`, [placeId])).length) {
    await q(`insert into picks(folder_id, place_id) values ($1,$2)`, [rows[0].id, placeId]);
  }
  revalidatePath("/my-pick");
  return listFolders(u.id);
}

export async function renameFolder(folderId: string, name: string): Promise<Folder[]> {
  const u = await requireUser();
  const n = name.trim().slice(0, 40);
  if (!n || !(await ownsFolder(u.id, folderId))) throw new Error("invalid");
  await q(`update pick_folders set name = $1 where id = $2`, [n, folderId]);
  revalidatePath("/my-pick");
  return listFolders(u.id);
}

export async function deleteFolder(folderId: string): Promise<Folder[]> {
  const u = await requireUser();
  if (!(await ownsFolder(u.id, folderId))) throw new Error("invalid");
  await q(`delete from pick_folders where id = $1 and kind = 'custom'`, [folderId]);
  revalidatePath("/my-pick");
  return listFolders(u.id);
}
