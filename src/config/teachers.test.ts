import { describe, expect, it } from "vitest";
import { KOKORO_VOICES, TEACHER_COLORS, blankTeacher, isLevel, kokoroVoiceLabel, validateTeacher, type Teacher } from "./teachers";

const valid = { name: "Ana", city: "Austin", country: "USA", accent: "US", personality: "Warm and curious." };
const ok = (input: unknown) => {
  const r = validateTeacher(input, "ana");
  if (typeof r === "string") throw new Error(`expected a teacher, got ${r}`);
  return r;
};

describe("validateTeacher", () => {
  it.each([null, undefined, "x", 42])("rejects non-object input %j with the first error key", (input) => {
    expect(validateTeacher(input, "id")).toBe("teacher.err.name");
  });

  it("reports missing fields in a fixed order", () => {
    expect(validateTeacher({}, "id")).toBe("teacher.err.name");
    expect(validateTeacher({ name: "A" }, "id")).toBe("teacher.err.city");
    expect(validateTeacher({ name: "A", city: "B" }, "id")).toBe("teacher.err.country");
    expect(validateTeacher({ name: "A", city: "B", country: "USA" }, "id")).toBe("teacher.err.accent");
    expect(validateTeacher({ name: "A", city: "B", country: "USA", accent: "US" }, "id")).toBe("teacher.err.personality");
  });

  it("treats whitespace-only fields as missing", () => {
    expect(validateTeacher({ ...valid, name: "   " }, "id")).toBe("teacher.err.name");
  });

  it("rejects a country or accent outside the whitelist", () => {
    expect(validateTeacher({ ...valid, country: "Brazil" }, "id")).toBe("teacher.err.country");
    expect(validateTeacher({ ...valid, accent: "BR" }, "id")).toBe("teacher.err.accent");
  });

  it("trims and cuts text fields to their limits", () => {
    const long = (n: number) => "x".repeat(n + 10);
    const t = ok({
      ...valid,
      name: `  ${long(40)}  `,
      city: long(60),
      vibe: long(60),
      tagline: long(80),
      backstory: long(800),
      personality: long(2000),
    });
    expect([t.name, t.city, t.vibe, t.tagline, t.backstory, t.personality].map((s) => s.length)).toEqual([40, 60, 60, 80, 800, 2000]);
  });

  it("ignores non-string text and drops unknown fields", () => {
    const t = ok({ ...valid, vibe: 5, tagline: { a: 1 }, evil: "<script>" });
    expect(t.vibe).toBe("");
    expect(t.tagline).toBe("");
    expect(t).not.toHaveProperty("evil");
    expect(t.id).toBe("ana");
  });

  it.each([
    [5, 1.3],
    [0.1, 0.7],
    [1.1, 1.1],
    ["abc", 1],
    [0, 1],
    [undefined, 1],
  ])("clamps speakingRate %j to %j", (speakingRate, want) => {
    expect(ok({ ...valid, voice: { speakingRate } }).voice.speakingRate).toBe(want);
  });

  it.each([
    [50, 10],
    [-50, -10],
    [3, 3],
    ["x", 0],
  ])("clamps pitch %j to %j", (pitch, want) => {
    expect(ok({ ...valid, voice: { pitch } }).voice.pitch).toBe(want);
  });

  it("whitelists the language code and defaults the voice name", () => {
    expect(ok({ ...valid, voice: { languageCode: "en-GB" } }).voice).toMatchObject({ languageCode: "en-GB", name: "en-US-Neural2-F" });
    expect(ok({ ...valid, voice: { languageCode: "pt-BR" } }).voice.languageCode).toBe("en-US");
  });

  it("whitelists the Kokoro voice and filters preferred voices", () => {
    const t = ok({ ...valid, localVoice: { kokoro: "xx_fake", preferred: ["A", 1, "B", null, ..."CDEFGHIJ"] } });
    expect(t.localVoice.kokoro).toBe("af_heart");
    expect(t.localVoice.preferred).toEqual(["A", "B", "C", "D", "E", "F", "G", "H"]);
    expect(ok({ ...valid, localVoice: { kokoro: "bm_george" } }).localVoice.kokoro).toBe("bm_george");
    expect(ok({ ...valid, localVoice: { preferred: "A" } }).localVoice.preferred).toEqual([]);
  });

  it("picks a preset color or falls back to the first", () => {
    const c = TEACHER_COLORS[2];
    expect(ok({ ...valid, avatarGradient: c.gradient })).toMatchObject({ avatarGradient: c.gradient, accentText: c.text });
    expect(ok({ ...valid, avatarGradient: "bg-red-500", accentText: "text-red-500" })).toMatchObject({
      avatarGradient: TEACHER_COLORS[0].gradient,
      accentText: TEACHER_COLORS[0].text,
    });
  });

  it.each(["/avatars/mayron.webp", "/api/avatars/ana-123.webp"])("keeps avatarUrl %j", (avatarUrl) => {
    expect(ok({ ...valid, avatarUrl }).avatarUrl).toBe(avatarUrl);
  });

  it.each([
    "https://evil.com/a.webp",
    "/avatars/../secret.webp",
    "/avatars/Ana.webp",
    "/avatars/a.png",
    "/avatars/a/b.webp",
    "//avatars/a.webp",
    "",
  ])("drops avatarUrl %j", (avatarUrl) => {
    expect(ok({ ...valid, avatarUrl })).not.toHaveProperty("avatarUrl");
  });

  it("round-trips a filled-in blank teacher unchanged", () => {
    const t: Teacher = { ...blankTeacher(), ...valid, id: "ana" };
    expect(ok(t)).toEqual(t);
  });
});

describe("blankTeacher", () => {
  it("returns a fresh object each time", () => {
    const a = blankTeacher();
    a.localVoice.preferred.push("x");
    expect(blankTeacher().localVoice.preferred).toEqual([]);
  });

  it("fails validation until filled in", () => {
    expect(validateTeacher(blankTeacher(), "")).toBe("teacher.err.name");
  });
});

describe("isLevel", () => {
  it.each(["beginner", "intermediate", "advanced"])("accepts %j", (v) => expect(isLevel(v)).toBe(true));
  it.each(["Beginner", "expert", "", null, 1, undefined])("rejects %j", (v) => expect(isLevel(v)).toBe(false));
});

describe("kokoroVoiceLabel", () => {
  it("names the voice and its group", () => {
    expect(kokoroVoiceLabel("af_heart")).toBe("Heart (EUA, feminina)");
    expect(kokoroVoiceLabel("bm_george")).toBe("George (Reino Unido, masculina)");
  });

  it("falls back to the id for an unknown group", () => {
    expect(kokoroVoiceLabel("zz_bob")).toBe("Bob (zz_bob)");
  });

  it("knows the group of every shipped voice", () => {
    for (const v of KOKORO_VOICES) expect(kokoroVoiceLabel(v)).not.toContain(v);
  });
});
