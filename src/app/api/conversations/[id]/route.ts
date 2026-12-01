import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { fail, readJson, requireUser, withErrors } from "@/lib/http";
import { isUuid, MAX_CONVERSATIONS } from "@/lib/userData";
import type { Message } from "@/store/chat";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Messages are stored in the client's shape; check only what the server relies on, and cap the size. */
const MAX_MESSAGES_JSON = 2_000_000;
function cleanMessages(v: unknown): Message[] | null {
  if (!Array.isArray(v) || JSON.stringify(v).length > MAX_MESSAGES_JSON) return null;
  const ok = v.every((m) => m && typeof m === "object" && typeof m.id === "string" && (m.role === "teacher" || m.role === "student"));
  return ok ? (v as Message[]) : null;
}
const time = (v: unknown) => new Date(typeof v === "number" && Number.isFinite(v) && v > 0 ? v : Date.now());

/** Upsert one conversation (body: the client's Session). Only its owner can overwrite it. */
export const PUT = withErrors("conversations", "Não foi possível salvar a conversa.", async (req: Request, { params }: Ctx) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { id } = await params;
  const b = await readJson(req);
  const messages = cleanMessages(b.messages);
  if (!isUuid(id) || typeof b.teacherId !== "string" || !b.teacherId || b.teacherId.length > 80 || !messages) return fail("Requisição inválida.");
  const row = { teacherId: b.teacherId, updatedAt: time(b.updatedAt), messages };
  const saved = await db
    .insert(conversations)
    .values({ id, userId: u.userId, createdAt: time(b.createdAt), ...row })
    .onConflictDoUpdate({ target: conversations.id, set: row, setWhere: eq(conversations.userId, u.userId) })
    .returning({ id: conversations.id });
  if (!saved.length) return fail("Conversa não encontrada.", 404); // the id belongs to someone else
  // Keep the newest MAX_CONVERSATIONS.
  await db.execute(sql`
    delete from ${conversations} where ${conversations.userId} = ${u.userId} and ${conversations.id} not in (
      select ${conversations.id} from ${conversations} where ${conversations.userId} = ${u.userId}
      order by ${conversations.updatedAt} desc limit ${MAX_CONVERSATIONS})`);
  return NextResponse.json({ ok: true });
});

export const DELETE = withErrors("conversations", "Não foi possível excluir a conversa.", async (_req: Request, { params }: Ctx) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const { id } = await params;
  if (!isUuid(id)) return fail("Requisição inválida.");
  await db.delete(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, u.userId)));
  return NextResponse.json({ ok: true });
});
