import { NextResponse } from "next/server";
import { fail, MAX_AUDIO_BYTES, requireUser, withErrors } from "@/lib/http";
import { getObject, putObject } from "@/lib/s3";
import { isUuid } from "@/lib/userData";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ msgId: string }> };
/** The user id is part of the key, so a user can only ever reach their own recordings. */
const key = (userId: string, msgId: string) => `rec/${userId}/${msgId}`;

/** Saves the student's recording of one turn. Body: the raw audio, with its Content-Type. */
export const PUT = withErrors("recordings", "Não foi possível salvar a gravação.", async (req: Request, { params }: Ctx) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { msgId } = await params;
  if (!isUuid(msgId)) return fail("Requisição inválida.");
  if (Number(req.headers.get("content-length")) > MAX_AUDIO_BYTES) return fail("Áudio muito longo.", 413);
  const data = Buffer.from(await req.arrayBuffer());
  if (!data.length) return fail("Áudio ausente.");
  if (data.length > MAX_AUDIO_BYTES) return fail("Áudio muito longo.", 413);
  const type = req.headers.get("content-type") ?? "";
  await putObject(key(u.userId, msgId), data, /^audio\/[\w.+-]+(;.*)?$/.test(type) ? type : "application/octet-stream");
  return NextResponse.json({ ok: true });
});

export const GET = withErrors("recordings", "Não foi possível carregar a gravação.", async (_req: Request, { params }: Ctx) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { msgId } = await params;
  const obj = isUuid(msgId) ? await getObject(key(u.userId, msgId)) : null;
  if (!obj) return fail("Gravação não encontrada.", 404);
  return new Response(new Uint8Array(obj.data), { headers: { "Content-Type": obj.contentType, "Cache-Control": "private, max-age=31536000, immutable" } });
});
