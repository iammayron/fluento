import { expect, test, vi } from "vitest";
import { saveTeachers } from "@/lib/teacherStore";
import { POST } from "./route";

vi.mock("@/lib/teacherStore", () => ({ listTeachers: vi.fn(async () => []), newTeacherId: vi.fn(() => "new"), saveTeachers: vi.fn() }));

test("POST rejects an invalid teacher with 400 and saves nothing", async () => {
  for (const body of ["{}", "not json"]) {
    const res = await POST(new Request("http://x/api/teachers", { method: "POST", body }));
    expect(res.status).toBe(400);
    expect(typeof (await res.json()).error).toBe("string");
  }
  expect(saveTeachers).not.toHaveBeenCalled();
});
