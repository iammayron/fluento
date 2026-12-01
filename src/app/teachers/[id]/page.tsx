import { TeacherEditorPage } from "@/components/TeacherEditorPage";

export default async function EditTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TeacherEditorPage id={id} />;
}
