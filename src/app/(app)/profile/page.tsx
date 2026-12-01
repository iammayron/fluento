"use client";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { Eyebrow } from "@/components/atoms/Eyebrow";
import { Hint } from "@/components/atoms/Hint";
import { UserAvatar } from "@/components/atoms/UserAvatar";
import { ConfirmDialog } from "@/components/molecules/ConfirmDialog";
import { useSessionUser } from "@/components/providers/SessionUser";
import { PageShell } from "@/components/templates/PageShell";
import { requestJson } from "@/lib/apiClient";
import { useT } from "@/i18n";

export default function ProfilePage() {
  const t = useT();
  const user = useSessionUser();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await requestJson("/api/me", { method: "DELETE" }, "profile.deleteError");
      // Full reload: the session row is gone, so the landing page renders signed out.
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : t("profile.deleteError"));
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <PageShell backHref="/app" backLabel={t("menu.backToChat")} title={t("profile.title")}>
      <div className="max-w-xl space-y-6 pb-12">
        {user && (
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <UserAvatar src={user.image} name={user.name || user.email} size={64} />
              <div className="min-w-0 space-y-2">
                <div>
                  <Eyebrow>{t("profile.name")}</Eyebrow>
                  <p className="truncate text-sm text-fg">{user.name}</p>
                </div>
                <div>
                  <Eyebrow>{t("profile.email")}</Eyebrow>
                  <p className="truncate text-sm text-fg-muted">{user.email}</p>
                </div>
              </div>
            </div>
            <div className="mt-3">
              <Hint>{t("profile.fromGoogle")}</Hint>
            </div>
          </Card>
        )}

        <Card className="border-danger/40 p-5">
          <h2 className="text-sm font-semibold text-error">{t("profile.danger")}</h2>
          <p className="mt-1 text-sm text-fg-subtle">{t("profile.deleteHint")}</p>
          {error && <p className="mt-3 text-sm text-error" role="alert">{error}</p>}
          <Button variant="danger" className="mt-4" onClick={() => setConfirming(true)}>
            {t("profile.delete")}
          </Button>
        </Card>
      </div>
      {confirming && (
        <ConfirmDialog
          title={t("profile.confirmTitle")}
          message={t("profile.confirmMessage")}
          confirmLabel={t("profile.delete")}
          busy={busy}
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
    </PageShell>
  );
}
