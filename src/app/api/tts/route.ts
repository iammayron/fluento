import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { kokoroSynthesize } from "@/lib/kokoroServer";
import { getTeacher } from "@/lib/teacherStore";
import { isCloudConfigured, synthesize } from "@/lib/tts";

export const runtime = "nodejs";
export const maxDuration = 30;

/** On-demand TTS for any teacher line, word or phrase (Kokoro or Cloud). */
export async function POST(req: Request) {
  try {
    const { teacherId, draft, text, slow, provider } = await req.json();
    // `draft` = unsaved teacher from the editor's voice preview; otherwise look the teacher up.
    // Placeholders must pass validation (accent/country are checked against lists); only the voice matters here.
    const teacher = draft ? validateTeacher({ ...draft, name: draft.name || "Preview", city: "x", country: "USA", accent: "US", personality: "x" }, "preview") : await getTeacher(teacherId);
    if (!teacher || typeof teacher === "string" || typeof text !== "string" || !text.trim() || text.length > 600) {
      return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
    }
    if (provider === "kokoro") return NextResponse.json(await kokoroSynthesize(teacher, text, slow === true));
    if (!isCloudConfigured()) return NextResponse.json({ error: "Cloud TTS não configurado." }, { status: 501 });
    const payload = await synthesize(teacher, text, { slow: slow === true });
    return NextResponse.json(payload);
  } catch (e) {
    console.error("[tts]", e);
    return NextResponse.json({ error: "Falha ao gerar áudio." }, { status: 500 });
  }
}
