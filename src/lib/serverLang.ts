import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export type ExplainLang = "pt" | "en";

/** The app language the student picked (prefs.uiLang). Portuguese by default. */
export async function explainLang(userId: string): Promise<ExplainLang> {
  const [row] = await db.select({ prefs: users.prefs }).from(users).where(eq(users.id, userId)).limit(1);
  return row?.prefs.uiLang === "en" ? "en" : "pt";
}

/** Appended to a prompt when explanations should be in English instead of Portuguese. */
export const ENGLISH_EXPLANATIONS =
  "LANGUAGE OVERRIDE: the student set the app to English. Write every explanation and note field (the ones named *_pt) in simple, friendly ENGLISH instead of Portuguese. Translations of the teacher's lines (portuguese_translation, pt) stay in Brazilian Portuguese.";
