"use client";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useDismiss } from "@/hooks/useDismiss";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/atoms/Badge";
import { Card } from "@/components/atoms/Card";

export type MenuItem = {
  label: string;
  icon?: ReactNode;
  /** Small chip after the label, e.g. "Em breve". */
  badge?: string;
  danger?: boolean;
} & ({ href: string; onSelect?: never } | { onSelect: () => void; href?: never });

/**
 * Menu button: `trigger` inside a button that opens a dropdown Card (role="menu", right-aligned).
 * Focus moves to the first item; ArrowUp/Down/Home/End move it; Esc closes and refocuses the trigger;
 * Tab or an outside click closes. Items are links (`href`) or actions (`onSelect`).
 */
export function Menu({ label, trigger, header, items }: { label: string; trigger: ReactNode; header?: ReactNode; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);

  useDismiss(ref, close, { enabled: open });

  const itemEls = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  useEffect(() => {
    if (open) itemEls()[0]?.focus();
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    const els = itemEls();
    const i = els.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      els[(n + els.length) % els.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i < 0 ? -1 : i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(-1);
    else if (e.key === "Tab") close();
    else if (e.key === "Escape") {
      close();
      triggerRef.current?.focus();
    }
  };

  const itemClass = (danger?: boolean) =>
    cn(
      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition focus:bg-white/10",
      danger ? "text-error hover:bg-error/10" : "text-fg-muted hover:bg-white/5 hover:text-fg",
    );

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className="flex rounded-full transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {trigger}
      </button>
      {open && (
        <Card ref={menuRef} id={id} role="menu" aria-label={label} onKeyDown={onKeyDown} className="absolute right-0 top-10 z-30 w-64 p-1.5 shadow-2xl shadow-black/60">
          {header && <div className="mb-1 border-b border-line px-2.5 pb-2.5 pt-1.5">{header}</div>}
          {items.map((it) => {
            const body = (
              <>
                {it.icon && <span className={cn("shrink-0", it.danger ? "text-error" : "text-fg-subtle")} aria-hidden>{it.icon}</span>}
                <span className="flex-1">{it.label}</span>
                {it.badge && <Badge>{it.badge}</Badge>}
              </>
            );
            return it.href ? (
              <Link key={it.label} href={it.href} role="menuitem" tabIndex={-1} onClick={close} className={itemClass(it.danger)}>
                {body}
              </Link>
            ) : (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  close();
                  it.onSelect?.();
                }}
                className={itemClass(it.danger)}
              >
                {body}
              </button>
            );
          })}
        </Card>
      )}
    </div>
  );
}
