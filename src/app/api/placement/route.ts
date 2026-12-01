import { NextResponse } from "next/server";
import { CEFRS, PLACEMENT_QUESTIONS, type Cefr, type PlacementAnswerNote, type PlacementResult } from "@/config/placement";
import { summarizePlacement } from "@/lib/gemini";
import { explainLang } from "@/lib/serverLang";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Re-validates the client's notes: they end up in a prompt. */
function cleanNote(v: unknown): PlacementAnswerNote | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const s = (x: unknown) => (typeof x === "string" ? x.slice(0, 1500) : "");
  return { transcript: s(o.transcript), notes: s(o.notes), estimate: CEFRS.includes(o.estimate as Cefr) ? (o.estimate as Cefr) : "none" };
}

/** Step 2: JSON { notes: (PlacementAnswerNote | null)[] } -> final level. null = skipped. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { notes?: unknown[] };
    const notes = PLACEMENT_QUESTIONS.map((_, i) => cleanNote(body.notes?.[i]));
    const lang = await explainLang();
    if (notes.every((n) => !n)) {
      const en = lang === "en";
      const none: PlacementResult = {
        cefr: "A1",
        level: "beginner",
        summary_pt: en
          ? "You skipped every question, so we'll start from the basics. No problem: just talk and the level adjusts, and you can retake the test whenever you like."
          : "Você pulou todas as perguntas, então vamos começar do básico. Sem problema: é só conversar que o nível se ajusta, e você pode refazer o teste quando quiser.",
        strengths_pt: [],
        focus_pt: [en ? "Answer with short sentences, even with mistakes: what matters now is speaking." : "Responder com frases curtas, mesmo com erros: o importante agora é falar."],
        date: new Date().toISOString(),
      };
      return NextResponse.json(none);
    }
    return NextResponse.json(await summarizePlacement(notes, lang));
  } catch (e) {
    console.error("[placement]", e);
    return NextResponse.json({ error: "Não foi possível avaliar o teste. Tente novamente." }, { status: 500 });
  }
}
