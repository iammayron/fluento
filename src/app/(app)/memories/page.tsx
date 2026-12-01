"use client";
import { Brain } from "lucide-react";
import { Badge } from "@/components/atoms/Badge";
import { Card } from "@/components/atoms/Card";
import { PageShell } from "@/components/templates/PageShell";
import { useT } from "@/i18n";

export default function MemoriesPage() {
  const t = useT();
  return (
    <PageShell backHref="/app" backLabel={t("menu.backToChat")} title={t("memories.title")}>
      <Card className="max-w-xl p-6">
        <div className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-fg-subtle" aria-hidden />
          <Badge>{t("memories.soon")}</Badge>
        </div>
        <p className="mt-3 text-sm text-fg-muted">{t("memories.body")}</p>
      </Card>
    </PageShell>
  );
}
