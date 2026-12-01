import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { fail, readJson, requireUser, withErrors } from "@/lib/http";
import { kokoroSynthesize } from "@/lib/kokoroServer";
import { getObject, putObject } from "@/lib/s3";
import { getTeacher } from "@/lib/teacherStore";
import type { TtsPayload } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Shared by every user: the same voice, speed and text always give the same audio. */
const cacheKey = (voice: string, slow: boolean, text: string) =>
  `tts/${voice}/${slow ? "s" : "n"}/${createHash("sha256").update(text.trim()).digest("hex").slice(0, 32)}.wav`;

/** On-demand Kokoro TTS for any teacher line, word or phrase, cached in S3. Body: { teacherId | draft, text, slow }. */
export const POST = withErrors("tts", "Falha ao gerar áudio.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { teacherId, draft, text, slow } = await readJson<{ teacherId: unknown; draft: Record<string, unknown>; text: unknown; slow: unknown }>(req);
  // `draft` = unsaved teacher from the editor's voice preview; otherwise look the teacher up.
  // Placeholders must pass validation (accent/country are checked against lists); only the voice matters here.
  const teacher = draft
    ? validateTeacher({ ...draft, name: draft.name || "Preview", city: "x", country: "USA", accent: "US", personality: "x" }, "preview")
    : await getTeacher(u.userId, teacherId);
  if (!teacher || typeof teacher === "string" || typeof text !== "string" || !text.trim() || text.length > 600) return fail("Requisição inválida.");

  const key = cacheKey(teacher.localVoice.kokoro, slow === true, text);
  // A cache outage must not take the voices down: treat it as a miss.
  const hit = await getObject(key).catch((e) => (console.warn("[tts] cache read", e), null));
  if (hit) return NextResponse.json({ audioBase64: hit.data.toString("base64"), mimeType: hit.contentType } satisfies TtsPayload);
  const started = Date.now();
  const audio = await kokoroSynthesize(teacher, text, slow === true);
  console.info(`[timing] tts kokoro ${text.length} chars ${Date.now() - started}ms`);
  void putObject(key, Buffer.from(audio.audioBase64, "base64"), audio.mimeType).catch((e) => console.warn("[tts] cache write", e));
  return NextResponse.json(audio);
});
