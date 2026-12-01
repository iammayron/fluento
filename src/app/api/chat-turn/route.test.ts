import { beforeEach, expect, test, vi } from "vitest";
import { getTeacher } from "@/lib/teacherStore";
import { MAX_AUDIO_BYTES } from "@/lib/http";
import { DEFAULT_TEACHERS } from "@/config/teachers";
import { POST } from "./route";

vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/serverLang", () => ({ explainLang: async () => "pt" }));
vi.mock("@/lib/teacherStore", () => ({ getTeacher: vi.fn() }));
vi.mock("@/lib/whisperServer", () => ({ whisperWordTimings: vi.fn(async () => [{ word: "hi", start: 0, end: 0.4 }]) }));
vi.mock("@/lib/gemini", () => ({
  quickReply: vi.fn(async () => ({ raw_transcript: "hi", english_text: "Hi!", portuguese_translation: "Oi!" })),
  evaluateAudio: vi.fn(() => new Promise((r) => setTimeout(() => r({ score: 1 }), 5))),
}));

const turn = (audio: Blob, teacherId = "liam") => {
  const form = new FormData();
  form.append("audio", audio, "a.wav");
  form.append("teacherId", teacherId);
  return POST(new Request("http://x/api/chat-turn", { method: "POST", body: form }));
};

beforeEach(() => vi.mocked(getTeacher).mockImplementation(async (_userId, id) => (id === "liam" ? DEFAULT_TEACHERS[0] : null)));

test("400 for an unknown teacher", async () => {
  const res = await turn(new Blob([new Uint8Array(4)]), "nobody");
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "Professor inválido." });
});

test("413 for oversized audio", async () => {
  const res = await turn(new Blob([new Uint8Array(MAX_AUDIO_BYTES + 1)]));
  expect(res.status).toBe(413);
});

test("streams NDJSON: reply, timings, then the slower evaluation", async () => {
  const res = await turn(new Blob([new Uint8Array(4)]));
  expect(res.headers.get("Content-Type")).toBe("application/x-ndjson; charset=utf-8");
  const events = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
  expect(events.map((e) => e.type)).toEqual(["reply", "timings", "evaluation"]);
  expect(events[2].evaluation).toEqual({ score: 1 });
});
