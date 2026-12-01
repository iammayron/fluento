import { expect, test, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/teacherStore", () => ({ getTeacher: vi.fn(async () => null) }));
vi.mock("@/lib/kokoroServer", () => ({ kokoroSynthesize: vi.fn() }));

test("bad JSON is a 400, not a 500", async () => {
  const res = await POST(new Request("http://x/api/tts", { method: "POST", body: "{nope" }));
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "Requisição inválida." });
});
