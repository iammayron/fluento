import Link from "next/link";
import { buttonClass } from "@/components/atoms/Button";
import { cn } from "@/lib/cn";
import { hrefFor, tFor, type PublicLang } from "@/i18n/server";

/**
 * Top bar + footer for the public pages. A page component, not a route layout:
 * layouts don't get searchParams, and the language lives in `?lang=`.
 */
export function PublicShell({ lang, path, children }: { lang: PublicLang; path: string; children: React.ReactNode }) {
  const t = tFor(lang);
  const href = hrefFor(lang);
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href={href("/")} aria-label="Fluento">
            <img src="/logo.svg" alt="Fluento" className="h-8 w-auto" />
          </Link>
          <div className="flex items-center gap-3">
            <nav aria-label={t("landing.langSwitch")} className="flex rounded-full border border-line p-0.5 text-2xs font-semibold">
              {(["pt", "en"] as const).map((l) => (
                <Link
                  key={l}
                  href={hrefFor(l)(path)}
                  hrefLang={l === "pt" ? "pt-BR" : "en"}
                  aria-current={l === lang ? "true" : undefined}
                  className={cn("rounded-full px-2.5 py-1 uppercase transition", l === lang ? "bg-white/10 text-fg" : "text-fg-faint hover:text-fg")}
                >
                  {l}
                </Link>
              ))}
            </nav>
            {path !== "/login" && (
              <Link href={href("/login")} className={buttonClass({ variant: "secondary", size: "sm", pill: true })}>
                {t("landing.signIn")}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-fg-faint">
          <span>{t("landing.copyright", { year: new Date().getFullYear() })}</span>
          <nav className="flex gap-5">
            <Link href={href("/terms")} className="transition hover:text-fg">{t("landing.terms")}</Link>
            <Link href={href("/privacy")} className="transition hover:text-fg">{t("landing.privacy")}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
