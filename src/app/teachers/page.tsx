"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { IconButton } from "@/components/atoms/IconButton";
import { ConfirmDialog } from "@/components/molecules/ConfirmDialog";
import { TeacherRow } from "@/components/molecules/TeacherRow";
import { PageShell } from "@/components/templates/PageShell";
import { deleteTeacher, loadTeachers } from "@/lib/teachersClient";
import { useChat } from "@/store/chat";
import { useT } from "@/i18n";

// Links styled like Button sm (variant ai / primary): the Button atom renders a <button>, not a link.
const linkBtn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition";

export default function TeachersPage() {
  const tr = useT();
  const teachers = useChat((s) => s.teachers);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const confirming = teachers.find((t) => t.id === confirmId);

  useEffect(() => {
    loadTeachers().catch(() => setError(tr("teachers.loadError")));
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
      backHref="/"
      backLabel={tr("teachers.back")}
      title={tr("sidebar.teachers")}
      actions={
        <>
          <Link href="/teachers/new?ai=1" className={`${linkBtn} border border-accent/50 bg-accent/10 text-accent-fg hover:bg-accent/20`}>
            <Sparkles className="h-4 w-4" /> {tr("editor.createAi")}
          </Link>
          <Link href="/teachers/new" className={`${linkBtn} bg-accent text-white hover:bg-accent-hover`}>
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
                    disabled={teachers.length === 1}
                    title={teachers.length === 1 ? tr("form.keepOne") : undefined}
                    aria-label={tr("teachers.delete", { name: t.name })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </div>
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
