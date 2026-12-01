"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Avatar } from "@/components/atoms/Avatar";
import { deleteTeacher, loadTeachers } from "@/lib/teachersClient";
import { useChat } from "@/store/chat";
import { useT } from "@/i18n";

export default function TeachersPage() {
  const tr = useT();
  const teachers = useChat((s) => s.teachers);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadTeachers().catch(() => setError(tr("teachers.loadError")));
  }, []);

  const remove = async (id: string) => {
    setError("");
    try {
      await deleteTeacher(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("form.deleteError"));
    }
    setConfirmId(null);
  };

  return (
    <div className="min-h-dvh bg-surface text-zinc-100">
      {/* Centered to the same column as the list, like the create/edit pages. */}
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-8">
          <Link href="/" aria-label={tr("teachers.back")} className="text-zinc-400 transition hover:text-zinc-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-sm font-semibold">{tr("sidebar.teachers")}</h1>
          <Link
            href="/teachers/new?ai=1"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/50 bg-indigo-500/10 px-3 py-1.5 text-sm font-medium text-indigo-200 transition hover:bg-indigo-500/20"
          >
            <Sparkles className="h-4 w-4" /> {tr("editor.createAi")}
          </Link>
          <Link href="/teachers/new" className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-500">
            <Plus className="h-4 w-4" /> {tr("editor.new")}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
        <ul className="space-y-2">
            {error && <li className="text-sm text-rose-300">{error}</li>}
            {teachers.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-xl border border-line bg-elevated p-3">
                <Avatar teacher={t} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{t.name}</span>
                    <span className="rounded bg-white/10 px-1.5 py-px text-[10px] font-semibold text-zinc-300">{t.accent}</span>
                  </div>
                  <p className="truncate text-xs text-zinc-500">
                    {[t.tagline || t.vibe, `${t.city}, ${t.country}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {confirmId === t.id ? (
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => remove(t.id)} className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/30">
                      {tr("form.deleteTitle", { name: t.name })}
                    </button>
                    <button onClick={() => setConfirmId(null)} className="rounded-lg px-2 py-1.5 text-xs text-zinc-400 hover:bg-white/5">
                      {tr("common.cancel")}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <Link href={`/teachers/${t.id}`} aria-label={tr("editor.editNamed", { name: t.name })} className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100">
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button
                      onClick={() => setConfirmId(t.id)}
                      disabled={teachers.length === 1}
                      title={teachers.length === 1 ? tr("form.keepOne") : undefined}
                      aria-label={tr("teachers.delete", { name: t.name })}
                      className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/5 hover:text-rose-300 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
      </main>
    </div>
  );
}
