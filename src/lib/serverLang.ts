import "server-only";
import { cookies } from "next/headers";

export type ExplainLang = "pt" | "en";

/** The app language the student picked (set as the `fala-lang` cookie by AppLanguage). Portuguese by default. */
export async function explainLang(): Promise<ExplainLang> {
  return (await cookies()).get("fala-lang")?.value === "en" ? "en" : "pt";
}

/** Appended to a prompt when explanations should be in English instead of Portuguese. */
export const ENGLISH_EXPLANATIONS =
  "LANGUAGE OVERRIDE: the student set the app to English. Write every explanation and note field (the ones named *_pt) in simple, friendly ENGLISH instead of Portuguese. Translations of the teacher's lines (portuguese_translation, pt) stay in Brazilian Portuguese.";
