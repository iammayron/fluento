import { beforeEach, expect, test, vi } from "vitest";
import { kokoroSynthesize } from "@/lib/kokoroServer";
import { getObject, putObject } from "@/lib/s3";
import { DEFAULT_TEACHERS } from "@/config/teachers";
import { POST } from "./route";

const auth = vi.hoisted(() => ({ user: { id: "u1" } as { id: string } | null }));
vi.mock("@/lib/auth", () => ({ auth: async () => (auth.user ? { user: auth.user } : null) }));
vi.mock("@/lib/teacherStore", () => ({ getTeacher: vi.fn(async (_u: string, id: unknown) => (id === "liam" ? DEFAULT_TEACHERS[0] : null)) }));
vi.mock("@/lib/kokoroServer", () => ({ kokoroSynthesize: vi.fn(async () => ({ audioBase64: "AAA=", mimeType: "audio/wav" })) }));
vi.mock("@/lib/s3", () => ({ getObject: vi.fn(async () => null), putObject: vi.fn(async () => {}) }));

const post = (body: string) => POST(new Request("http://x/api/tts", { method: "POST", body }));

beforeEach(() => {
  auth.user = { id: "u1" };
  vi.clearAllMocks();
});

test("401 when signed out", async () => {
  auth.user = null;
  expect((await post(JSON.stringify({ teacherId: "liam", text: "Hi" }))).status).toBe(401);
  expect(kokoroSynthesize).not.toHaveBeenCalled();
});

test("bad JSON is a 400, not a 500", async () => {
  const res = await post("{nope");
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "Requisição inválida." });
});

test("a miss runs Kokoro and stores the audio; a hit skips Kokoro", async () => {
  const body = JSON.stringify({ teacherId: "liam", text: " Hi ", slow: true });
  expect(await (await post(body)).json()).toEqual({ audioBase64: "AAA=", mimeType: "audio/wav" });
  const key = vi.mocked(putObject).mock.calls[0][0];
  expect(key).toMatch(new RegExp(`^tts/${DEFAULT_TEACHERS[0].localVoice.kokoro}/s/[0-9a-f]{32}\\.wav$`));

  vi.mocked(getObject).mockResolvedValueOnce({ data: Buffer.from("cached"), contentType: "audio/wav" });
  vi.mocked(kokoroSynthesize).mockClear();
  expect(await (await post(JSON.stringify({ teacherId: "liam", text: "Hi", slow: true }))).json()).toEqual({ audioBase64: Buffer.from("cached").toString("base64"), mimeType: "audio/wav" });
  expect(vi.mocked(getObject).mock.calls.at(-1)![0]).toBe(key); // trimmed text, same key
  expect(kokoroSynthesize).not.toHaveBeenCalled();
});

test("a cache read failure falls back to Kokoro", async () => {
  vi.mocked(getObject).mockRejectedValueOnce(new Error("s3 down"));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect((await post(JSON.stringify({ teacherId: "liam", text: "Hi" }))).status).toBe(200);
  expect(kokoroSynthesize).toHaveBeenCalledOnce();
});
