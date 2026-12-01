"use client";
import type { Teacher, TeacherId } from "@/config/teachers";
import { useChat } from "@/store/chat";
import { requestJson } from "./apiClient";

const call = <T>(url: string, init: RequestInit = {}) => requestJson<T>(url, init, "teachers.saveError");

export async function createTeacher(draft: Teacher): Promise<Teacher> {
  const t = await call<Teacher>("/api/teachers", { method: "POST", body: JSON.stringify(draft) });
  useChat.getState().setTeachers([...useChat.getState().teachers, t]);
  return t;
}

export async function updateTeacher(id: TeacherId, draft: Teacher): Promise<Teacher> {
  const t = await call<Teacher>(`/api/teachers/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(draft) });
  useChat.getState().setTeachers(useChat.getState().teachers.map((x) => (x.id === id ? t : x)));
  return t;
}

/** The server also deletes that teacher's conversations; here they're dropped and the chat moves to another teacher if needed. */
export async function deleteTeacher(id: TeacherId) {
  await call(`/api/teachers/${encodeURIComponent(id)}`, { method: "DELETE" });
  const st = useChat.getState();
  const rest = st.teachers.filter((t) => t.id !== id);
  st.removeTeacherSessions(id);
  st.setTeachers(rest);
  if (st.activeTeacher === id) st.setTeacher(rest[0].id); // rest is never empty: the seeds can't be deleted
}
