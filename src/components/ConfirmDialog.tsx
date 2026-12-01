"use client";
import { useEffect, useRef } from "react";
import { useT } from "@/i18n";

/** Small destructive-action confirmation. Focus starts on Cancel, so Enter never deletes by accident; Esc cancels. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !busy && onCancel()}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-msg"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-line bg-elevated p-6"
      >
        <h2 id="confirm-title" className="text-base font-semibold">{title}</h2>
        <p id="confirm-msg" className="mt-1.5 text-sm text-zinc-400">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} onClick={onCancel} disabled={busy} className="rounded-lg border border-line px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/5 disabled:opacity-50">
            {t("common.cancel")}
          </button>
          <button onClick={onConfirm} disabled={busy} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-500 disabled:opacity-50">
            {busy ? t("common.deleting") : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
