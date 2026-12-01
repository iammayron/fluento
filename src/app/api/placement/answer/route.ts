import { NextResponse } from "next/server";
import { PLACEMENT_QUESTIONS } from "@/config/placement";
import { assessPlacementAnswer } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/** Step 1: assess one answer while the student moves on to the next question. FormData: index, audio. */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const index = Number(form.get("index"));
    const audio = form.get("audio");
    if (!Number.isInteger(index) || index < 0 || index >= PLACEMENT_QUESTIONS.length) {
      return NextResponse.json({ error: "Pergunta inválida." }, { status: 400 });
    }
    if (!(audio instanceof Blob) || audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Áudio inválido." }, { status: 400 });
    }
    return NextResponse.json(await assessPlacementAnswer(index, { data: Buffer.from(await audio.arrayBuffer()), mimeType: audio.type || "audio/wav" }));
  } catch (e) {
    console.error("[placement/answer]", e);
    return NextResponse.json({ error: "Falha ao analisar a resposta." }, { status: 500 });
  }
}
