import { NextResponse } from "next/server";
import { isLevel } from "@/config/teachers";
import { wordInfo } from "@/lib/gemini";
import { explainLang } from "@/lib/serverLang";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Body: { text, sentence, level } -> WordInfo for the click-a-word card. */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as { text?: unknown; sentence?: unknown; level?: unknown };
    const text = typeof b.text === "string" ? b.text.trim().slice(0, 120) : "";
    if (!text) return NextResponse.json({ error: "Texto vazio." }, { status: 400 });
    const sentence = typeof b.sentence === "string" ? b.sentence.trim().slice(0, 600) : text;
    return NextResponse.json(await wordInfo(text, sentence, isLevel(b.level) ? b.level : "intermediate", await explainLang()));
  } catch (e) {
    console.error("[word-info]", e);
    return NextResponse.json({ error: "Não consegui explicar essa palavra agora." }, { status: 500 });
  }
}
