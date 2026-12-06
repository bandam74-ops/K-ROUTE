import { getPhoto } from "@/server/places";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const photo = await getPhoto((await params).id);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(photo.bytes), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
