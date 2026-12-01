import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations, users } from "@/db/schema";
import { requireUser, withErrors } from "@/lib/http";
import { listTeachers } from "@/lib/teacherStore";
import { MAX_CONVERSATIONS } from "@/lib/userData";
import type { AppState } from "@/store/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Everything the app loads at start (store hydrate()). */
export const GET = withErrors("state", "Não foi possível carregar seus dados.", async () => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const [user, convs, teachers] = await Promise.all([
    db.select({ prefs: users.prefs, placement: users.placement }).from(users).where(eq(users.id, u.userId)).then((r) => r[0]),
    db.select().from(conversations).where(eq(conversations.userId, u.userId)).orderBy(desc(conversations.updatedAt)).limit(MAX_CONVERSATIONS),
    listTeachers(u.userId),
  ]);
  const body: AppState = {
    prefs: user?.prefs ?? {},
    placement: user?.placement ?? null,
    conversations: convs.map((c) => ({ id: c.id, teacherId: c.teacherId, createdAt: c.createdAt.getTime(), updatedAt: c.updatedAt.getTime(), messages: c.messages })),
    teachers,
  };
  return NextResponse.json(body);
});
