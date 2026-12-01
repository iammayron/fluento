import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { fail, readJson, requireUser, withErrors } from "@/lib/http";
import { insertTeacher, listTeachers, newTeacherId } from "@/lib/teacherStore";

export const runtime = "nodejs";

/** Creates one of the user's own teachers. The list comes with GET /api/state. */
export const POST = withErrors("teachers", "Erro ao salvar professor.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const body = await readJson(req);
  const t = validateTeacher(body, newTeacherId(String(body.name ?? ""), await listTeachers(u.userId)));
  if (typeof t === "string") return fail(t);
  await insertTeacher(u.userId, t);
  return NextResponse.json(t, { status: 201 });
});
