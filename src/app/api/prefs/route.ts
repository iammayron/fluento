import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fail, readJson, requireUser, withErrors } from "@/lib/http";
import { cleanPrefs } from "@/lib/userData";

export const runtime = "nodejs";

/** Merges the valid fields of the body into the user's prefs. Returns the merged prefs. */
export const PATCH = withErrors("prefs", "Não foi possível salvar suas preferências.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const patch = cleanPrefs(await readJson(req));
  if (!Object.keys(patch).length) return fail("Requisição inválida.");
  const [row] = await db
    .update(users)
    .set({ prefs: sql`${users.prefs} || ${JSON.stringify(patch)}::jsonb` })
    .where(eq(users.id, u.userId))
    .returning({ prefs: users.prefs });
  return NextResponse.json(row?.prefs ?? patch);
});
