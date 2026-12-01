import { TeacherEditorPage } from "@/components/templates/TeacherEditorPage";

export default async function EditTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TeacherEditorPage id={id} />;
}
