import type { Metadata } from "next";
import { privacy } from "@/content/legal";
import { langOf } from "@/i18n/server";
import { LegalArticle } from "@/components/organisms/LegalArticle";
import { PublicShell } from "@/components/templates/PublicShell";

export const metadata: Metadata = { title: "Política de privacidade" };

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const lang = langOf((await searchParams).lang);
  return (
    <PublicShell lang={lang} path="/privacy">
      <LegalArticle doc={privacy[lang]} />
    </PublicShell>
  );
}
