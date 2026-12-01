import fs from "node:fs/promises";
import path from "node:path";
import { AVATAR_DIR } from "@/lib/avatarGen";

export const runtime = "nodejs";

/** Serves avatars generated at runtime (data/avatars). */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[a-z0-9-]+\.webp$/.test(file)) return new Response("Not found", { status: 404 }); // also blocks ../ traversal
  try {
    const img = await fs.readFile(path.join(AVATAR_DIR, file));
    return new Response(new Uint8Array(img), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
