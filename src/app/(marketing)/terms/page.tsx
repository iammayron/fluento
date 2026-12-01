import type { Metadata } from "next";
import { terms } from "@/content/legal";
import { langOf } from "@/i18n/server";
import { LegalArticle } from "@/components/organisms/LegalArticle";
import { PublicShell } from "@/components/templates/PublicShell";

export const metadata: Metadata = { title: "Termos de uso" };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const lang = langOf((await searchParams).lang);
  return (
    <PublicShell lang={lang} path="/terms">
      <LegalArticle doc={terms[lang]} />
    </PublicShell>
  );
}
