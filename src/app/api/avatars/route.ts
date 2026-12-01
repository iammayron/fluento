import { NextResponse } from "next/server";
import { generateAvatar, saveAvatar } from "@/lib/avatarGen";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Generates a portrait for a (possibly unsaved) teacher and returns its URL. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const draft = {
    name: s(b.name, 40),
    city: s(b.city, 60),
    country: s(b.country, 60),
    vibe: s(b.vibe, 60),
    tagline: s(b.tagline, 80),
    backstory: s(b.backstory, 800),
    appearance: s(b.appearance, 300),
    avatarGradient: s(b.avatarGradient, 80),
  };
  if (!draft.name || !draft.city || !draft.country) {
    return NextResponse.json({ error: "Preencha nome, cidade e país antes de gerar a foto." }, { status: 400 });
  }
  try {
    return NextResponse.json({ url: await saveAvatar(await generateAvatar(draft), draft.name) });
  } catch (e) {
    console.error("[avatars]", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao gerar a foto." }, { status: 502 });
  }
}
