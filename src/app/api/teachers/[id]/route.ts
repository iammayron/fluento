import { NextResponse } from "next/server";
import { isSeedTeacher, validateTeacher } from "@/config/teachers";
import { fail, readJson, requireUser, withErrors } from "@/lib/http";
import { deleteTeacher, updateTeacher } from "@/lib/teacherStore";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };
const SEED_LOCKED = "Os professores padrão não podem ser alterados.";

export const PUT = withErrors("teachers/[id]", "Erro ao salvar professor.", async (req: Request, { params }: Ctx) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { id } = await params;
  if (isSeedTeacher(id)) return fail(SEED_LOCKED, 403);
  const t = validateTeacher(await readJson(req), id);
  if (typeof t === "string") return fail(t);
  if (!(await updateTeacher(u.userId, t))) return fail("Professor não encontrado.", 404);
  return NextResponse.json(t);
});

export const DELETE = withErrors("teachers/[id]", "Erro ao excluir professor.", async (_req: Request, { params }: Ctx) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { id } = await params;
  if (isSeedTeacher(id)) return fail(SEED_LOCKED, 403);
  if (!(await deleteTeacher(u.userId, id))) return fail("Professor não encontrado.", 404);
  return NextResponse.json({ ok: true });
});
