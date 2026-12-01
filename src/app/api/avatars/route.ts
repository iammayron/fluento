import { NextResponse } from "next/server";
import { generateAvatar, saveAvatar } from "@/lib/avatarGen";
import { fail, readJson, requireUser, str, withErrors } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Generates a portrait for a (possibly unsaved) teacher and returns its URL. */
export const POST = withErrors("avatars", "Falha ao gerar a foto.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const b = await readJson(req);
  const draft = {
    name: str(b.name, 40),
    city: str(b.city, 60),
    country: str(b.country, 60),
    vibe: str(b.vibe, 60),
    tagline: str(b.tagline, 80),
    backstory: str(b.backstory, 800),
    appearance: str(b.appearance, 300),
    avatarGradient: str(b.avatarGradient, 80),
  };
  if (!draft.name || !draft.city || !draft.country) return fail("Preencha nome, cidade e país antes de gerar a foto.");
  return NextResponse.json({ url: await saveAvatar(await generateAvatar(draft), draft.name, u.userId) });
});
