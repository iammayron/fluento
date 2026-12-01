import { describe, expect, it } from "vitest";
import { cleanPlacement, cleanPrefs, isUuid } from "./userData";

describe("cleanPrefs", () => {
  it("keeps every valid field", () => {
    const p = {
      level: "advanced",
      autoPlay: false,
      playbackRate: 1.25,
      uiLang: "en",
      micId: "abc",
      speakerId: "",
      showTranslations: true,
      activeTeacher: "ana-2",
      activeConversationId: "0b5e2c1a-7d4e-4b8a-9f3c-2a1b3c4d5e6f",
      assistantLang: "pt",
    };
    expect(cleanPrefs(p)).toEqual(p);
  });

  it("drops unknown and malformed fields", () => {
    expect(
      cleanPrefs({
        level: "expert",
        autoPlay: "yes",
        playbackRate: 5,
        uiLang: "es",
        micId: "x".repeat(300),
        activeTeacher: "Ana/../x",
        activeConversationId: "not-a-uuid",
        assistantLang: 1,
        isAdmin: true,
      }),
    ).toEqual({});
  });

  it("keeps a null active conversation (none open)", () => {
    expect(cleanPrefs({ activeConversationId: null })).toEqual({ activeConversationId: null });
  });

  it.each([null, undefined, "x", 3, []])("is {} for %j", (v) => {
    expect(cleanPrefs(v)).toEqual({});
  });

  it.each([0.24, 2.01, NaN])("rejects playbackRate %j", (playbackRate) => {
    expect(cleanPrefs({ playbackRate })).toEqual({});
  });
});

describe("cleanPlacement", () => {
  const valid = { cefr: "B2", level: "intermediate", summary_pt: "ok", strengths_pt: ["a"], focus_pt: ["b"], date: "2026-01-01T00:00:00Z" };

  it("keeps a valid result", () => {
    expect(cleanPlacement(valid)).toEqual(valid);
  });

  it("rejects a bad cefr, level or missing summary", () => {
    for (const bad of [{ cefr: "D1" }, { level: "pro" }, { summary_pt: 1 }, { date: undefined }]) expect(cleanPlacement({ ...valid, ...bad })).toBeNull();
    expect(cleanPlacement(null)).toBeNull();
  });

  it("filters list items and caps sizes", () => {
    const r = cleanPlacement({ ...valid, strengths_pt: ["a", 1, null], focus_pt: "nope", summary_pt: "x".repeat(5000) })!;
    expect(r.strengths_pt).toEqual(["a"]);
    expect(r.focus_pt).toEqual([]);
    expect(r.summary_pt).toHaveLength(2000);
  });
});

it("isUuid", () => {
  expect(isUuid("0B5E2C1A-7d4e-4b8a-9f3c-2a1b3c4d5e6f")).toBe(true);
  expect(isUuid("../x")).toBe(false);
  expect(isUuid(1)).toBe(false);
});
