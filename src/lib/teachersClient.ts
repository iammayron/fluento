"use client";
import type { Teacher, TeacherId } from "@/config/teachers";
import { useChat } from "@/store/chat";
import { t, tMaybe } from "@/i18n";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ? tMaybe(body.error) : t("teachers.saveError"));
  return body as T;
}

export async function loadTeachers() {
  useChat.getState().setTeachers(await call<Teacher[]>("/api/teachers"));
}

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

/** Also drops that teacher's conversations and moves the chat to another teacher if needed. */
export async function deleteTeacher(id: TeacherId) {
  await call(`/api/teachers/${encodeURIComponent(id)}`, { method: "DELETE" });
  const st = useChat.getState();
  const rest = st.teachers.filter((t) => t.id !== id);
  st.removeTeacherSessions(id);
  useChat.setState({ teachers: rest, activeTeacher: st.activeTeacher === id ? rest[0].id : st.activeTeacher });
}
