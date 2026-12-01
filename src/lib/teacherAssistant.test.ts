import { afterEach, describe, expect, it, vi } from "vitest";
import { fitVoice } from "./teacherAssistant";

// Hoisted above the import: no Gemini client in tests.
vi.mock("./gemini", () => ({ getGemini: vi.fn() }));

const roll = (r: number) => vi.spyOn(Math, "random").mockReturnValue(r);
afterEach(() => vi.restoreAllMocks());

describe("fitVoice", () => {
  it("returns undefined while the gender is unknown", () => {
    expect(fitVoice(undefined, undefined, "UK")).toBeUndefined();
    expect(fitVoice("", undefined, "US")).toBeUndefined();
  });

  it.each([
    ["af_heart", undefined, "US"],
    ["af_heart", "female", undefined],
    ["am_puck", "male", "NYC"],
    ["am_puck", undefined, "CA"],
    ["bf_emma", "female", "UK"],
    ["bm_george", undefined, "AU"],
  ] as const)("keeps %s when it fits (%s, %s)", (current, gender, accent) => {
    expect(fitVoice(current, gender, accent)).toBeUndefined();
  });

  it("picks from the British pool when the accent leaves the American family", () => {
    roll(0);
    expect(fitVoice("af_heart", undefined, "UK")).toBe("bf_emma");
    roll(0.99);
    expect(fitVoice("af_heart", undefined, "SCO")).toBe("bf_isabella");
  });

  it("infers the gender from the current voice", () => {
    roll(0);
    expect(fitVoice("am_michael", undefined, "IE")).toBe("bm_george");
  });

  it("swaps the voice when the gender changes", () => {
    roll(0.5);
    expect(fitVoice("af_heart", "male", undefined)).toBe("am_fenrir");
    roll(0);
    expect(fitVoice("bm_george", "female", "ZA")).toBe("bf_emma");
  });

  it("picks an American voice when there is none yet", () => {
    roll(0.99);
    expect(fitVoice(undefined, "female", undefined)).toBe("af_sarah");
  });
});
