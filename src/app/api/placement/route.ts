import { NextResponse } from "next/server";
import { CEFRS, PLACEMENT_QUESTIONS, type Cefr, type PlacementAnswerNote, type PlacementResult } from "@/config/placement";
import { summarizePlacement } from "@/lib/gemini";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fail, readJson, requireUser, withErrors } from "@/lib/http";
import { explainLang } from "@/lib/serverLang";
import { cleanPlacement } from "@/lib/userData";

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
export const POST = withErrors("placement", "Não foi possível avaliar o teste. Tente novamente.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const body = await readJson<{ notes: unknown[] }>(req);
  const notes = PLACEMENT_QUESTIONS.map((_, i) => cleanNote(body.notes?.[i]));
  const lang = await explainLang(u.userId);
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
});

/** Saves the student's placement result (body: PlacementResult) and sets their level from it. */
export const PUT = withErrors("placement", "Não foi possível salvar o resultado do teste.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const placement = cleanPlacement(await readJson(req));
  if (!placement) return fail("Requisição inválida.");
  await db
    .update(users)
    .set({ placement, prefs: sql`${users.prefs} || ${JSON.stringify({ level: placement.level })}::jsonb` })
    .where(eq(users.id, u.userId));
  return NextResponse.json({ ok: true });
});
