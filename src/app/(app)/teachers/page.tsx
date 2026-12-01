"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { buttonClass } from "@/components/atoms/Button";
import { IconButton } from "@/components/atoms/IconButton";
import { ConfirmDialog } from "@/components/molecules/ConfirmDialog";
import { TeacherRow } from "@/components/molecules/TeacherRow";
import { PageShell } from "@/components/templates/PageShell";
import { isSeedTeacher } from "@/config/teachers";
import { deleteTeacher } from "@/lib/teachersClient";
import { useChat } from "@/store/chat";
import { useT } from "@/i18n";

export default function TeachersPage() {
  const tr = useT();
  const teachers = useChat((s) => s.teachers);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const confirming = teachers.find((t) => t.id === confirmId);

  useEffect(() => {
    useChat.getState().hydrate().catch(() => setError(tr("teachers.loadError")));
  }, []);

  const remove = async (id: string) => {
    setError("");
    setDeleting(true);
    try {
      await deleteTeacher(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("form.deleteError"));
    }
    setDeleting(false);
    setConfirmId(null);
  };

  return (
    <PageShell
      backHref="/app"
      backLabel={tr("teachers.back")}
      title={tr("sidebar.teachers")}
      actions={
        <>
          <Link href="/teachers/new?ai=1" className={buttonClass({ variant: "ai", size: "sm" })}>
            <Sparkles className="h-4 w-4" /> {tr("editor.createAi")}
          </Link>
          <Link href="/teachers/new" className={buttonClass({ size: "sm" })}>
            <Plus className="h-4 w-4" /> {tr("editor.new")}
          </Link>
        </>
      }
    >
      <ul className="space-y-2 pb-6">
        {error && <li className="text-sm text-error">{error}</li>}
        {teachers.map((t) => (
          <li key={t.id} className="rounded-xl border border-line bg-elevated p-3">
            <TeacherRow
              teacher={t}
              subtitle={[t.tagline || t.vibe, `${t.city}, ${t.country}`].filter(Boolean).join(" · ")}
              trailing={
                // The shipped teachers are shared and read-only.
                !isSeedTeacher(t.id) && (
                <div className="flex items-center gap-1">
                  <Link
                    href={`/teachers/${t.id}`}
                    aria-label={tr("editor.editNamed", { name: t.name })}
                    className="rounded-lg p-2 text-fg-subtle transition hover:bg-white/5 hover:text-fg"
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <IconButton
                    size="md"
                    onClick={() => setConfirmId(t.id)}
                    aria-label={tr("teachers.delete", { name: t.name })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </div>
                )
              }
            />
          </li>
        ))}
      </ul>

      {confirming && (
        <ConfirmDialog
          title={tr("form.deleteTitle", { name: confirming.name })}
          message={tr("form.deleteMsg", { name: confirming.name })}
          confirmLabel={tr("form.delete")}
          busy={deleting}
          onCancel={() => setConfirmId(null)}
          onConfirm={() => remove(confirming.id)}
        />
      )}
    </PageShell>
  );
}
