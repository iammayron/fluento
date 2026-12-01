import { NextResponse } from "next/server";
import { generateGreeting } from "@/lib/gemini";
import { fail, levelOr, readJson, requireUser, withErrors } from "@/lib/http";
import { getTeacher } from "@/lib/teacherStore";

export const runtime = "nodejs";
export const maxDuration = 30;

/** A fresh opening line for a new conversation. Body: { teacherId, level, avoid: string[] (recent openings) }. */
export const POST = withErrors("greeting", "Falha ao gerar a saudação.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const b = await readJson(req);
  const teacher = await getTeacher(u.userId, b.teacherId);
  if (!teacher) return fail("Professor inválido.");
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).filter((x): x is string => typeof x === "string").slice(0, 5).map((x) => x.slice(0, 300));
  return NextResponse.json(await generateGreeting(teacher, levelOr(b.level), avoid));
});
