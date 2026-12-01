import { expect, test, vi } from "vitest";
import { MAX_AUDIO_BYTES } from "@/lib/http";
import { POST } from "./route";

vi.mock("@/lib/gemini", () => ({ assessPlacementAnswer: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));

test("413 for oversized audio", async () => {
  const form = new FormData();
  form.append("index", "0");
  form.append("audio", new Blob([new Uint8Array(MAX_AUDIO_BYTES + 1)]), "a.wav");
  const res = await POST(new Request("http://x/api/placement/answer", { method: "POST", body: form }));
  expect(res.status).toBe(413);
  expect(await res.json()).toEqual({ error: "Áudio inválido." });
});
