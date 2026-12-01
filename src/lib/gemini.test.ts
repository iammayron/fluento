import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn();
vi.mock("@google/genai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@google/genai")>()),
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

vi.mock("@/db", () => ({ db: {} })); // serverLang (imported by gemini) loads the DB client

const { AiUnavailableError, generate, geminiModels } = await import("./gemini");
const { withErrors } = await import("./http");
const apiError = (status: number) => Object.assign(new Error(`status ${status}`), { status });

describe("geminiModels", () => {
  it("defaults to the current flash model then the lite fallback", () => {
    expect(geminiModels({})).toEqual(["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"]);
  });
  it("treats empty env values (compose's ${VAR:-}) as unset", () => {
    expect(geminiModels({ GEMINI_MODEL: "", GEMINI_FALLBACK_MODELS: "" })).toEqual(["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"]);
  });
  it("trims, drops blanks and duplicates, keeps order", () => {
    expect(geminiModels({ GEMINI_MODEL: "a", GEMINI_FALLBACK_MODELS: " b , ,a,c" })).toEqual(["a", "b", "c"]);
  });
});

describe("generate", () => {
  let clock = Date.UTC(2026, 0, 1);
  beforeEach(() => {
    // Each test starts past any cooldown a previous test left behind.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((clock += 10 * 60_000));
    generateContent.mockReset();
    process.env.GEMINI_API_KEY = "test";
    process.env.GEMINI_MODEL = "primary";
    process.env.GEMINI_FALLBACK_MODELS = "backup";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("uses the primary model when it answers", async () => {
    generateContent.mockResolvedValueOnce({ text: "ok" });
    await generate({ contents: "hi" });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["primary"]);
  });

  it.each([503, 429, 404])("falls back to the next model on %i", async (status) => {
    generateContent.mockRejectedValueOnce(apiError(status)).mockResolvedValueOnce({ text: "ok" });
    expect(await generate({ contents: "hi" })).toEqual({ text: "ok" });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["primary", "backup"]);
  });

  it("falls back on a 400 (a setting one model rejects) without cooling that model down", async () => {
    generateContent.mockRejectedValueOnce(apiError(400)).mockResolvedValue({ text: "ok" });
    expect(await generate({ contents: "1" })).toEqual({ text: "ok" });
    await generate({ contents: "2" });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["primary", "backup", "primary"]);
  });

  it("rethrows the 400 when every model rejects the request: our bug, not 'AI unavailable'", async () => {
    generateContent.mockRejectedValueOnce(apiError(400)).mockRejectedValueOnce(apiError(400));
    const err = await generate({ contents: "hi" }).catch((e) => e);
    expect(err).not.toBeInstanceOf(AiUnavailableError);
    expect(err).toMatchObject({ status: 400 });
  });

  it("does not fall back on other errors (e.g. 401 bad key)", async () => {
    generateContent.mockRejectedValueOnce(apiError(401));
    await expect(generate({ contents: "hi" })).rejects.toMatchObject({ status: 401 });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("throws AiUnavailableError (cause = last error) when every model is unavailable", async () => {
    generateContent.mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(429));
    const err = await generate({ contents: "hi" }).catch((e) => e);
    expect(err).toBeInstanceOf(AiUnavailableError);
    expect(err.cause).toMatchObject({ status: 429 });
  });

  it("skips a model that just failed for a minute, then tries it again", async () => {
    generateContent.mockRejectedValueOnce(apiError(503)).mockResolvedValue({ text: "ok" });
    await generate({ contents: "1" });
    await generate({ contents: "2" }); // primary cooling: straight to backup
    vi.setSystemTime(clock + 61_000);
    await generate({ contents: "3" });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["primary", "backup", "backup", "primary"]);
  });

  it("still tries every model when all of them are cooling", async () => {
    generateContent.mockRejectedValueOnce(apiError(503)).mockRejectedValueOnce(apiError(503));
    await generate({ contents: "1" }).catch(() => {});
    generateContent.mockResolvedValueOnce({ text: "ok" });
    expect(await generate({ contents: "2" })).toEqual({ text: "ok" });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["primary", "backup", "primary"]);
  });

  it("routes answer 503 ai.unavailable for it, so the client can tell the AI is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await withErrors("t", "generic", async () => {
      throw new AiUnavailableError("down");
    })();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "ai.unavailable" });
  });
});
