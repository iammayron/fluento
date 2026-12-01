import { NextResponse } from "next/server";
import { validateTeacher } from "@/config/teachers";
import { listTeachers, newTeacherId, saveTeachers } from "@/lib/teacherStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await listTeachers());
}

export async function POST(req: Request) {
  const list = await listTeachers();
  const body = await req.json().catch(() => null);
  const t = validateTeacher(body, newTeacherId(String(body?.name ?? ""), list));
  if (typeof t === "string") return NextResponse.json({ error: t }, { status: 400 });
  await saveTeachers([...list, t]);
  return NextResponse.json(t, { status: 201 });
}
