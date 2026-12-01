import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { UserMenu } from "@/components/organisms/UserMenu";

/** Full page with a sticky header (back arrow, optional breadcrumb, title, actions, user menu) over a `max-w-6xl` column. */
export function PageShell({
  backHref,
  backLabel,
  crumb,
  title,
  actions,
  children,
}: {
  backHref: string;
  backLabel: string;
  /** Parent page shown between the arrow and the title. */
  crumb?: { href: string; label: string };
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-surface text-fg">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-8">
          <Link href={backHref} aria-label={backLabel} className="mr-1 text-fg-subtle transition hover:text-fg">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          {crumb && (
            <>
              <Link href={crumb.href} className="text-sm text-fg-subtle transition hover:text-fg">
                {crumb.label}
              </Link>
              <ChevronRight className="h-4 w-4 text-fg-faint" aria-hidden />
            </>
          )}
          <h1 className="text-sm font-semibold">{title}</h1>
          <div className="ml-auto flex items-center gap-3">
            {actions}
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">{children}</main>
    </div>
  );
}
