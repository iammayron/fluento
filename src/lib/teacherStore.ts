import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { DEFAULT_TEACHERS, type Teacher } from "@/config/teachers";

const FILE = path.join(process.cwd(), "data", "teachers.json");

/** All teachers. Seeds the file with the built-in four on first run. */
export async function listTeachers(): Promise<Teacher[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Teacher[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    await saveTeachers(DEFAULT_TEACHERS);
    return DEFAULT_TEACHERS;
  }
}

export async function getTeacher(id: unknown): Promise<Teacher | null> {
  if (typeof id !== "string") return null;
  return (await listTeachers()).find((t) => t.id === id) ?? null;
}

/** Write to a temp file then rename, so a crash mid-write never leaves half a JSON file. */
export async function saveTeachers(list: Teacher[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(list, null, 2));
  await fs.rename(tmp, FILE);
}

export function newTeacherId(name: string, taken: Teacher[]): string {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "teacher";
  let id = base;
  for (let n = 2; taken.some((t) => t.id === id); n++) id = `${base}-${n}`;
  return id;
}
