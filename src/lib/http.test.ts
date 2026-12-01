import { describe, expect, test, vi } from "vitest";
import { MAX_AUDIO_BYTES, levelOr, readAudio, readJson, str, withErrors } from "./http";

const form = (blob?: Blob) => {
  const f = new FormData();
  if (blob) f.append("audio", blob, "a.wav");
  return f;
};

describe("readAudio", () => {
  test("400 when missing or empty", async () => {
    expect(await readAudio(form(), "audio")).toMatchObject({ status: 400 });
    expect(await readAudio(form(new Blob([])), "audio")).toMatchObject({ status: 400 });
  });
  test("413 when over the cap, accepted at the cap", async () => {
    expect(await readAudio(form(new Blob([new Uint8Array(MAX_AUDIO_BYTES + 1)])), "audio")).toMatchObject({ status: 413 });
    const ok = await readAudio(form(new Blob([new Uint8Array(MAX_AUDIO_BYTES)], { type: "audio/webm" })), "audio");
    expect(ok).toMatchObject({ mimeType: "audio/webm" });
    expect("data" in ok && ok.data.length).toBe(MAX_AUDIO_BYTES);
  });
  test("defaults the mime type to wav", async () => {
    expect(await readAudio(form(new Blob([new Uint8Array(4)])), "audio")).toMatchObject({ mimeType: "audio/wav" });
  });
});

test("str trims, caps and drops non-strings", () => {
  expect(str("  hello  ", 3)).toBe("hel");
  expect(str(42, 10)).toBe("");
  expect(str(undefined, 10)).toBe("");
});

test("levelOr falls back to intermediate", () => {
  expect(levelOr("beginner")).toBe("beginner");
  expect(levelOr("expert")).toBe("intermediate");
});

test("readJson returns {} for a bad or null body", async () => {
  const post = (body: string) => new Request("http://x", { method: "POST", body });
  expect(await readJson(post("{nope"))).toEqual({});
  expect(await readJson(post("null"))).toEqual({});
  expect(await readJson(post('{"a":1}'))).toEqual({ a: 1 });
});

test("withErrors logs and hides the exception message", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await withErrors("tag", "Falhou.", async () => {
    throw new Error("secret stack detail");
  })();
  expect(res.status).toBe(500);
  expect(await res.json()).toEqual({ error: "Falhou." });
  expect(log).toHaveBeenCalledWith("[tag]", expect.any(Error));
  log.mockRestore();
});
