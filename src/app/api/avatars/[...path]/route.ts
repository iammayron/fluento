import { getObject } from "@/lib/s3";
import { requireUser, withErrors } from "@/lib/http";

export const runtime = "nodejs";

const notFound = () => new Response("Not found", { status: 404 });

/** Serves an avatar generated in the app: /api/avatars/<userId>/<file>.webp, only to that user. */
export const GET = withErrors("avatars", "Falha ao carregar a foto.", async (_req: Request, { params }: { params: Promise<{ path: string[] }> }) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { path } = await params;
  const [owner, file, ...rest] = path;
  if (rest.length || owner !== u.userId || !/^[a-z0-9-]+\.webp$/.test(file ?? "")) return notFound(); // the regex also blocks ../
  const img = await getObject(`avatars/${owner}/${file}`);
  if (!img) return notFound();
  return new Response(new Uint8Array(img.data), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=31536000, immutable" } });
});
