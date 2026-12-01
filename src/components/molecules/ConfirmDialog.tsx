"use client";
import { useId, useRef } from "react";
import { useT } from "@/i18n";
import { Button } from "@/components/atoms/Button";
import { Dialog } from "./Dialog";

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
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      role="alertdialog"
      labelledBy={`${id}-title`}
      describedBy={`${id}-msg`}
      initialFocus={cancelRef}
      onClose={() => !busy && onCancel()}
    >
      <h2 id={`${id}-title`} className="text-base font-semibold">{title}</h2>
      <p id={`${id}-msg`} className="mt-1.5 text-sm text-fg-subtle">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? t("common.deleting") : confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
