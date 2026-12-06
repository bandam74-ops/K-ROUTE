import { getCurrentUser } from "@/server/auth";
import { exportBackup } from "@/server/backup";

export async function GET() {
  const u = await getCurrentUser();
  if (!u || u.role !== "admin") return new Response("Forbidden", { status: 403 });
  const data = await exportBackup();
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="k-route-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
