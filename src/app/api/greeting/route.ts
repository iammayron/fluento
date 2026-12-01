import { NextResponse } from "next/server";
import { isLevel } from "@/config/teachers";
import { generateGreeting } from "@/lib/gemini";
import { getTeacher } from "@/lib/teacherStore";

export const runtime = "nodejs";
export const maxDuration = 30;

/** A fresh opening line for a new conversation. Body: { teacherId, level, avoid: string[] (recent openings) }. */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as { teacherId?: unknown; level?: unknown; avoid?: unknown };
    const teacher = await getTeacher(b.teacherId);
    if (!teacher) return NextResponse.json({ error: "Professor inválido." }, { status: 400 });
    const avoid = (Array.isArray(b.avoid) ? b.avoid : []).filter((x): x is string => typeof x === "string").slice(0, 5).map((x) => x.slice(0, 300));
    return NextResponse.json(await generateGreeting(teacher, isLevel(b.level) ? b.level : "intermediate", avoid));
  } catch (e) {
    console.error("[greeting]", e);
    return NextResponse.json({ error: "Falha ao gerar a saudação." }, { status: 500 });
  }
}
