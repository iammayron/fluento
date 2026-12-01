import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser, withErrors } from "@/lib/http";
import { deletePrefix } from "@/lib/s3";

export const runtime = "nodejs";

/** Deletes the account: recordings and avatars in S3, then the user row (cascade drops accounts, auth sessions, conversations, teachers). */
export const DELETE = withErrors("me", "Não foi possível excluir a conta.", async () => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  await Promise.all([deletePrefix(`rec/${u.userId}/`), deletePrefix(`avatars/${u.userId}/`)]);
  await db.delete(users).where(eq(users.id, u.userId));
  return NextResponse.json({ ok: true });
});
