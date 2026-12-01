import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { fail, readJson, withErrors } from "@/lib/http";
import { kokoroSynthesize } from "@/lib/kokoroServer";
import { getTeacher } from "@/lib/teacherStore";

export const runtime = "nodejs";
export const maxDuration = 30;

/** On-demand Kokoro TTS for any teacher line, word or phrase. Body: { teacherId | draft, text, slow }. */
export const POST = withErrors("tts", "Falha ao gerar áudio.", async (req: Request) => {
  const { teacherId, draft, text, slow } = await readJson<{ teacherId: unknown; draft: Record<string, unknown>; text: unknown; slow: unknown }>(req);
  // `draft` = unsaved teacher from the editor's voice preview; otherwise look the teacher up.
  // Placeholders must pass validation (accent/country are checked against lists); only the voice matters here.
  const teacher = draft ? validateTeacher({ ...draft, name: draft.name || "Preview", city: "x", country: "USA", accent: "US", personality: "x" }, "preview") : await getTeacher(teacherId);
  if (!teacher || typeof teacher === "string" || typeof text !== "string" || !text.trim() || text.length > 600) return fail("Requisição inválida.");
  return NextResponse.json(await kokoroSynthesize(teacher, text, slow === true));
});
