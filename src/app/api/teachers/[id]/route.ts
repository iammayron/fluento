import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { fail, readJson } from "@/lib/http";
import { listTeachers, saveTeachers } from "@/lib/teacherStore";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const list = await listTeachers();
  const i = list.findIndex((t) => t.id === id);
  if (i < 0) return fail("Professor não encontrado.", 404);
  const t = validateTeacher(await readJson(req), id);
  if (typeof t === "string") return fail(t);
  list[i] = t;
  await saveTeachers(list);
  return NextResponse.json(t);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const list = await listTeachers();
  if (!list.some((t) => t.id === id)) return fail("Professor não encontrado.", 404);
  if (list.length === 1) return fail("Mantenha pelo menos um professor.");
  await saveTeachers(list.filter((t) => t.id !== id));
  return NextResponse.json({ ok: true });
}
