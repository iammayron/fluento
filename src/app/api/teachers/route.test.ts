import { beforeEach, expect, test, vi } from "vitest";
import { insertTeacher, updateTeacher } from "@/lib/teacherStore";
import { POST } from "./route";
import { PUT, DELETE } from "./[id]/route";

const auth = vi.hoisted(() => ({ signedIn: true }));
vi.mock("@/lib/auth", () => ({ auth: async () => (auth.signedIn ? { user: { id: "u1" } } : null) }));
vi.mock("@/lib/teacherStore", () => ({
  listTeachers: vi.fn(async () => []),
  newTeacherId: vi.fn(() => "new"),
  insertTeacher: vi.fn(),
  updateTeacher: vi.fn(async () => true),
  deleteTeacher: vi.fn(async () => true),
}));

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  auth.signedIn = true;
  vi.clearAllMocks();
});

test("401 when signed out", async () => {
  auth.signedIn = false;
  expect((await POST(new Request("http://x/api/teachers", { method: "POST", body: "{}" }))).status).toBe(401);
});

test("POST rejects an invalid teacher with 400 and saves nothing", async () => {
  for (const body of ["{}", "not json"]) {
    const res = await POST(new Request("http://x/api/teachers", { method: "POST", body }));
    expect(res.status).toBe(400);
    expect(typeof (await res.json()).error).toBe("string");
  }
  expect(insertTeacher).not.toHaveBeenCalled();
});

test("a seed teacher can't be edited or deleted", async () => {
  const put = await PUT(new Request("http://x", { method: "PUT", body: "{}" }), ctx("mayron"));
  const del = await DELETE(new Request("http://x", { method: "DELETE" }), ctx("mayron"));
  for (const res of [put, del]) {
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/padrão/);
  }
  expect(updateTeacher).not.toHaveBeenCalled();
});

test("404 for a teacher the user doesn't have", async () => {
  const { deleteTeacher } = await import("@/lib/teacherStore");
  vi.mocked(deleteTeacher).mockResolvedValueOnce(false);
  expect((await DELETE(new Request("http://x", { method: "DELETE" }), ctx("ghost"))).status).toBe(404);
});
