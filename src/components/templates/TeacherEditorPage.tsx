"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, Sparkles } from "lucide-react";
import { loadTeachers } from "@/lib/teachersClient";
import { useChat } from "@/store/chat";
import { TeacherForm } from "@/components/organisms/TeacherForm";
import { useT } from "@/i18n";

/** Full-page create (/teachers/new) or edit (/teachers/[id]) screen. */
export function TeacherEditorPage({ id, openAssistant = false }: { id?: string; openAssistant?: boolean }) {
  const tr = useT();
  const router = useRouter();
  const [assistantOpen, setAssistantOpen] = useState(openAssistant);
  const teachers = useChat((s) => s.teachers);
  const [loaded, setLoaded] = useState(teachers.length > 0);
  const teacher = id ? teachers.find((t) => t.id === id) : undefined;

  useEffect(() => {
    loadTeachers().finally(() => setLoaded(true));
  }, []);

  const back = () => router.push("/teachers");
  const title = id ? (teacher ? tr("editor.editNamed", { name: teacher.name }) : tr("editor.edit")) : tr("editor.new");

  return (
    <div className="min-h-dvh bg-surface text-zinc-100">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-8">
          <Link href="/teachers" aria-label={tr("editor.back")} className="mr-1 text-zinc-400 transition hover:text-zinc-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <Link href="/teachers" className="text-sm text-zinc-400 transition hover:text-zinc-100">
            {tr("sidebar.teachers")}
          </Link>
          <ChevronRight className="h-4 w-4 text-zinc-600" aria-hidden />
          <h1 className="text-sm font-semibold">{title}</h1>
          {!assistantOpen && (
            <button
              onClick={() => setAssistantOpen(true)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/50 bg-indigo-500/10 px-3 py-1.5 text-sm font-medium text-indigo-200 transition hover:bg-indigo-500/20"
            >
              <Sparkles className="h-4 w-4" /> {id ? tr("editor.editAi") : tr("editor.createAi")}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
        {id && !teacher ? (
          <p className="text-sm text-zinc-400">{loaded ? tr("editor.notFound") : tr("common.loading")}</p>
        ) : (
          <TeacherForm key={id ?? "new"} initial={teacher} onDone={back} assistantOpen={assistantOpen} onAssistantClose={() => setAssistantOpen(false)} />
        )}
      </main>
    </div>
  );
}
