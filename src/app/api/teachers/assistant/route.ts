import { NextResponse } from "next/server";
import { assistantTurn, type AssistantPatch } from "@/lib/teacherAssistant";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Teacher-builder chat. Body: { lang: "pt" | "en", messages: {role, text}[], draft: AssistantPatch }. */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as { lang?: unknown; messages?: unknown; draft?: unknown };
    const lang = b.lang === "en" ? "en" : "pt";
    const messages = (Array.isArray(b.messages) ? b.messages : [])
      .filter((m): m is { role: "assistant" | "user"; text: string } => !!m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
      .slice(-30)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
    if (!messages.some((m) => m.role === "user")) return NextResponse.json({ error: "Mensagem vazia." }, { status: 400 });
    const draft = (b.draft && typeof b.draft === "object" ? b.draft : {}) as AssistantPatch;
    const safeDraft = Object.fromEntries(Object.entries(draft).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, (v as string).slice(0, 2000)]));
    return NextResponse.json(await assistantTurn({ lang, messages, draft: safeDraft }));
  } catch (e) {
    console.error("[teachers/assistant]", e);
    return NextResponse.json({ error: "O assistente não conseguiu responder. Tente de novo." }, { status: 500 });
  }
}
