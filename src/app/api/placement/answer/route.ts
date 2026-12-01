import { NextResponse } from "next/server";
import { PLACEMENT_QUESTIONS } from "@/config/placement";
import { assessPlacementAnswer } from "@/lib/gemini";
import { fail, readAudio, requireUser, withErrors } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Step 1: assess one answer while the student moves on to the next question. FormData: index, audio. */
export const POST = withErrors("placement/answer", "Falha ao analisar a resposta.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const form = await req.formData();
  const index = Number(form.get("index"));
  if (!Number.isInteger(index) || index < 0 || index >= PLACEMENT_QUESTIONS.length) return fail("Pergunta inválida.");
  const audio = await readAudio(form, "audio", { missing: "Áudio inválido.", tooBig: "Áudio inválido." });
  if ("error" in audio) return fail(audio.error, audio.status);
  return NextResponse.json(await assessPlacementAnswer(index, audio));
});
