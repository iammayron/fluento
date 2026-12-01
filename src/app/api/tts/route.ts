import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { kokoroSynthesize } from "@/lib/kokoroServer";
import { getTeacher } from "@/lib/teacherStore";

export const runtime = "nodejs";
export const maxDuration = 30;

/** On-demand Kokoro TTS for any teacher line, word or phrase. */
export async function POST(req: Request) {
  try {
    const { teacherId, draft, text, slow } = await req.json();
    // `draft` = unsaved teacher from the editor's voice preview; otherwise look the teacher up.
    // Placeholders must pass validation (accent/country are checked against lists); only the voice matters here.
    const teacher = draft ? validateTeacher({ ...draft, name: draft.name || "Preview", city: "x", country: "USA", accent: "US", personality: "x" }, "preview") : await getTeacher(teacherId);
    if (!teacher || typeof teacher === "string" || typeof text !== "string" || !text.trim() || text.length > 600) {
      return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
    }
    return NextResponse.json(await kokoroSynthesize(teacher, text, slow === true));
  } catch (e) {
    console.error("[tts]", e);
    return NextResponse.json({ error: "Falha ao gerar áudio." }, { status: 500 });
  }
}
