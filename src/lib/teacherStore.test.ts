import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TEACHERS, type Teacher } from "@/config/teachers";
import { getTeacher, listTeachers, newTeacherId } from "./teacherStore";

/** A tiny in-memory `teachers` table behind the query-builder calls teacherStore makes. */
const db = vi.hoisted(() => ({ rows: [] as { userId: string; id: string; data: unknown }[], where: null as null | ((r: { userId: string; id: string }) => boolean) }));
vi.mock("drizzle-orm", () => ({
  eq: (col: { name: string }, v: string) => (r: Record<string, string>) => r[col.name] === v,
  and: (...fs: ((r: unknown) => boolean)[]) => (r: unknown) => fs.every((f) => f(r)),
  asc: () => undefined,
}));
vi.mock("@/db/schema", () => ({ teachers: { userId: { name: "userId" }, id: { name: "id" }, data: { name: "data" }, createdAt: {} }, conversations: {} }));
vi.mock("@/db", () => {
  const query = () => {
    let f: (r: { userId: string; id: string }) => boolean = () => true;
    const q = {
      from: () => q,
      where: (w: typeof f) => ((f = w), q),
      orderBy: () => q,
      limit: () => q,
      then: (res: (v: unknown) => void) => res(db.rows.filter(f).map((r) => ({ data: r.data }))),
    };
    return q;
  };
  return { db: { select: query } };
});

const own = (userId: string, id: string) => ({ userId, id, data: { ...DEFAULT_TEACHERS[0], id, name: id } });

beforeEach(() => {
  db.rows = [own("u1", "ana"), own("u2", "bob")];
});

describe("listTeachers", () => {
  it("is the seeds then the user's own, never another user's", async () => {
    const ids = (await listTeachers("u1")).map((t) => t.id);
    expect(ids).toEqual([...DEFAULT_TEACHERS.map((t) => t.id), "ana"]);
  });
});

describe("getTeacher", () => {
  it("finds a seed for any user, without the DB", async () => {
    db.rows = [];
    expect(await getTeacher("anyone", DEFAULT_TEACHERS[0].id)).toEqual(DEFAULT_TEACHERS[0]);
  });

  it("finds the user's own teacher but not another user's", async () => {
    expect((await getTeacher("u1", "ana"))?.id).toBe("ana");
    expect(await getTeacher("u1", "bob")).toBeNull();
  });

  it("is null for a non-string id", async () => {
    expect(await getTeacher("u1", 42)).toBeNull();
  });
});

describe("newTeacherId", () => {
  const taken = (ids: string[]) => ids.map((id) => ({ id }) as Teacher);

  it("never reuses a seed id", () => {
    const seed = DEFAULT_TEACHERS[0];
    expect(newTeacherId(seed.name, DEFAULT_TEACHERS)).not.toBe(seed.id);
    expect(newTeacherId(seed.id, DEFAULT_TEACHERS)).toBe(`${seed.id}-2`);
  });

  it("slugs the name and counts up past taken ids", () => {
    expect(newTeacherId("Ana Lúcia", [])).toBe("ana-lucia");
    expect(newTeacherId("Ana", taken(["ana", "ana-2"]))).toBe("ana-3");
    expect(newTeacherId("!!!", [])).toBe("teacher");
  });
});
