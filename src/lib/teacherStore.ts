import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { DEFAULT_TEACHERS, type Teacher } from "@/config/teachers";
import { db } from "@/db";
import { conversations, teachers } from "@/db/schema";

/** Shipped teachers are read-only and shared; a user's own live in Postgres. */
const mine = (userId: string, id: string) => and(eq(teachers.userId, userId), eq(teachers.id, id));

/** The seeds, then the user's own teachers (oldest first). */
export async function listTeachers(userId: string): Promise<Teacher[]> {
  const rows = await db.select({ data: teachers.data }).from(teachers).where(eq(teachers.userId, userId)).orderBy(asc(teachers.createdAt));
  return [...DEFAULT_TEACHERS, ...rows.map((r) => r.data)];
}

/** A seed or one of the user's teachers; null for anything else (including another user's). */
export async function getTeacher(userId: string, id: unknown): Promise<Teacher | null> {
  if (typeof id !== "string") return null;
  const seed = DEFAULT_TEACHERS.find((t) => t.id === id);
  if (seed) return seed;
  const [row] = await db.select({ data: teachers.data }).from(teachers).where(mine(userId, id)).limit(1);
  return row?.data ?? null;
}

export async function insertTeacher(userId: string, t: Teacher) {
  await db.insert(teachers).values({ userId, id: t.id, data: t });
}

/** false when the user has no teacher with that id. */
export async function updateTeacher(userId: string, t: Teacher): Promise<boolean> {
  return (await db.update(teachers).set({ data: t }).where(mine(userId, t.id)).returning({ id: teachers.id })).length > 0;
}

/** Also deletes the teacher's conversations. false when the user has no teacher with that id. */
export async function deleteTeacher(userId: string, id: string): Promise<boolean> {
  const gone = (await db.delete(teachers).where(mine(userId, id)).returning({ id: teachers.id })).length > 0;
  if (gone) await db.delete(conversations).where(and(eq(conversations.userId, userId), eq(conversations.teacherId, id)));
  return gone;
}

/** A slug of the name that no teacher in `taken` (seeds + the user's own, from listTeachers) uses. */
export function newTeacherId(name: string, taken: Teacher[]): string {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "teacher";
  let id = base;
  for (let n = 2; taken.some((t) => t.id === id); n++) id = `${base}-${n}`;
  return id;
}
