"use client";
import { useEffect, type RefObject } from "react";

/**
 * Calls `onDismiss` on Escape or a pointerdown outside `ref`. `capture` listens for Escape in the capture phase
 * and stops it there, so a menu inside a Dialog closes without also closing the Dialog.
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  onDismiss: () => void,
  { enabled = true, capture = false }: { enabled?: boolean; capture?: boolean } = {},
) {
  useEffect(() => {
    if (!enabled) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onDismiss();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (capture) e.stopPropagation();
      onDismiss();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, capture);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, capture);
    };
  }, [ref, onDismiss, enabled, capture]);
}
