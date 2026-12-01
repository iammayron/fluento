import { TeacherEditorPage } from "@/components/templates/TeacherEditorPage";

/** /teachers/new?ai=1 opens with the assistant chat already open ("Criar com IA"). */
export default async function NewTeacherPage({ searchParams }: { searchParams: Promise<{ ai?: string }> }) {
  const { ai } = await searchParams;
  return <TeacherEditorPage openAssistant={ai === "1"} />;
}
