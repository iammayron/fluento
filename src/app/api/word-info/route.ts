import { NextResponse } from "next/server";
import { wordInfo } from "@/lib/gemini";
import { fail, levelOr, readJson, requireUser, str, withErrors } from "@/lib/http";
import { explainLang } from "@/lib/serverLang";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Body: { text, sentence, level } -> WordInfo for the click-a-word card. */
export const POST = withErrors("word-info", "Não consegui explicar essa palavra agora.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const b = await readJson(req);
  const text = str(b.text, 120);
  if (!text) return fail("Texto vazio.");
  const sentence = typeof b.sentence === "string" ? str(b.sentence, 600) : text;
  return NextResponse.json(await wordInfo(text, sentence, levelOr(b.level), await explainLang(u.userId)));
});
