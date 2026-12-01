"use client";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { Scrim } from "@/components/atoms/Scrim";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal: Scrim + panel. Esc and a backdrop click call `onClose`; focus starts on `initialFocus` or the first
 * focusable element. Keeps `aria-modal="true"`: AudioRecorder looks for it to pause its keyboard shortcuts.
 */
export function Dialog({
  onClose,
  size = "sm",
  role = "dialog",
  labelledBy,
  describedBy,
  initialFocus,
  className,
  children,
}: {
  onClose: () => void;
  size?: "sm" | "md";
  role?: "dialog" | "alertdialog";
  labelledBy?: string;
  describedBy?: string;
  initialFocus?: RefObject<HTMLElement | null>;
  className?: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (initialFocus?.current ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    // Mount only: re-focusing on every render would steal focus from what the user is typing in.
  }, []);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <Scrim onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={cn("w-full rounded-2xl border border-line bg-elevated p-6", size === "sm" ? "max-w-sm" : "max-w-md", className)}
      >
        {children}
      </div>
    </Scrim>
  );
}
