import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hrefFor, langOf, tFor } from "@/i18n/server";
import { Card } from "@/components/atoms/Card";
import { GoogleSignInButton } from "@/components/organisms/GoogleSignInButton";
import { PublicShell } from "@/components/templates/PublicShell";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ lang?: string | string[]; error?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  if ((await auth())?.user) redirect("/app");
  const { lang: rawLang, error } = await searchParams;
  const lang = langOf(rawLang);
  const t = tFor(lang);
  const href = hrefFor(lang);

  return (
    <PublicShell lang={lang} path="/login">
      <div className="relative grid min-h-[calc(100vh-10rem)] place-items-center overflow-hidden px-5 py-16">
        <div aria-hidden className="pointer-events-none absolute top-1/4 h-72 w-72 rounded-full bg-accent/15 blur-3xl" />
        <Card className="relative w-full max-w-sm p-8 text-center shadow-2xl shadow-black/60">
          <img src="/logo-mark.svg" alt="" className="mx-auto h-14 w-14" />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">{t("login.title")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-fg-subtle">{t("login.lead")}</p>
          {error && (
            <p role="alert" className="mt-5 rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
              {t("login.error")}
            </p>
          )}
          <GoogleSignInButton label={t("landing.google")} className="mt-7 w-full py-2.5" />
          <p className="mt-6 text-2xs leading-relaxed text-fg-faint">
            {/* Unfilled {terms}/{privacy} placeholders become links. */}
            {t("login.agree").split(/(\{terms\}|\{privacy\})/).map((part, i) =>
              part === "{terms}" || part === "{privacy}" ? (
                <Link key={i} href={href(part === "{terms}" ? "/terms" : "/privacy")} className="underline underline-offset-2 hover:text-fg">
                  {t(part === "{terms}" ? "login.termsLink" : "login.privacyLink")}
                </Link>
              ) : (
                part
              ),
            )}
          </p>
        </Card>
      </div>
    </PublicShell>
  );
}
