"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { isSeedTeacher } from "@/config/teachers";
import { useChat } from "@/store/chat";
import { Button } from "@/components/atoms/Button";
import { TeacherForm } from "@/components/organisms/TeacherForm";
import { PageShell } from "./PageShell";
import { useT } from "@/i18n";

/** Full-page create (/teachers/new) or edit (/teachers/[id]) screen. */
export function TeacherEditorPage({ id, openAssistant = false }: { id?: string; openAssistant?: boolean }) {
  const tr = useT();
  const router = useRouter();
  const [assistantOpen, setAssistantOpen] = useState(openAssistant);
  const teachers = useChat((s) => s.teachers);
  // TeacherForm reads the teacher list (free colours), so it waits for the user's data.
  const hydrated = useChat((s) => s.hydrated);
  const [failed, setFailed] = useState(false);
  const loaded = hydrated || failed;
  // Seeds are read-only: their edit page is "not found".
  const teacher = id && !isSeedTeacher(id) ? teachers.find((t) => t.id === id) : undefined;

  useEffect(() => {
    useChat.getState().hydrate().catch(() => setFailed(true));
  }, []);

  const back = () => router.push("/teachers");
  const title = id ? (teacher ? tr("editor.editNamed", { name: teacher.name }) : tr("editor.edit")) : tr("editor.new");

  return (
    <PageShell
      backHref="/teachers"
      backLabel={tr("editor.back")}
      crumb={{ href: "/teachers", label: tr("sidebar.teachers") }}
      title={title}
      actions={
        !assistantOpen && (
          <Button variant="ai" size="sm" onClick={() => setAssistantOpen(true)}>
            <Sparkles className="h-4 w-4" /> {id ? tr("editor.editAi") : tr("editor.createAi")}
          </Button>
        )
      }
    >
      {!hydrated || (id && !teacher) ? (
        <p className="text-sm text-fg-subtle">{failed ? tr("data.loadError") : loaded ? tr("editor.notFound") : tr("common.loading")}</p>
      ) : (
        <TeacherForm key={id ?? "new"} initial={teacher} onDone={back} assistantOpen={assistantOpen} onAssistantClose={() => setAssistantOpen(false)} />
      )}
    </PageShell>
  );
}
