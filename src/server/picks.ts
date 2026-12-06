import "server-only";
import { q } from "./db";

export type Folder = { id: string; name: string; kind: string; sort: number; placeIds: string[] };

export async function listFolders(userId: string): Promise<Folder[]> {
  const rows = await q<{ id: string; name: string; kind: string; sort: number; place_ids: string[] | null }>(
    `select f.id::text, f.name, f.kind, f.sort,
            array_remove(array_agg(p.place_id order by p.created_at desc), null) as place_ids
       from pick_folders f left join picks p on p.folder_id = f.id
      where f.user_id = $1
      group by f.id order by f.sort, f.created_at`,
    [userId],
  );
  return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, sort: r.sort, placeIds: r.place_ids ?? [] }));
}

export async function ownsFolder(userId: string, folderId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(folderId)) return false;
  return (await q(`select 1 from pick_folders where id = $1 and user_id = $2`, [folderId, userId])).length > 0;
}
