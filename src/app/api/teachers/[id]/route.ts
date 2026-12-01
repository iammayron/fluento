import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { listTeachers, saveTeachers } from "@/lib/teacherStore";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const list = await listTeachers();
  const i = list.findIndex((t) => t.id === id);
  if (i < 0) return NextResponse.json({ error: "Professor não encontrado." }, { status: 404 });
  const t = validateTeacher(await req.json().catch(() => null), id);
  if (typeof t === "string") return NextResponse.json({ error: t }, { status: 400 });
  list[i] = t;
  await saveTeachers(list);
  return NextResponse.json(t);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const list = await listTeachers();
  if (!list.some((t) => t.id === id)) return NextResponse.json({ error: "Professor não encontrado." }, { status: 404 });
  if (list.length === 1) return NextResponse.json({ error: "Mantenha pelo menos um professor." }, { status: 400 });
  await saveTeachers(list.filter((t) => t.id !== id));
  return NextResponse.json({ ok: true });
}
