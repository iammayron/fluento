import { describe, expect, it } from "vitest";
import { evaluationSchema } from "./geminiSchema";
import { CATS, TYPES, sanitizeEvaluation } from "./sanitize";
import { pt } from "@/i18n/pt";
import type { Schema } from "@google/genai";

const seg = (type: string, original: string, corrected = "", error_category = "Nenhum", explanation_pt = "") => ({
  type,
  original,
  corrected,
  error_category,
  explanation_pt,
});
const segsOf = (raw: Record<string, unknown>) => sanitizeEvaluation(raw).diff_segments;

describe("sanitizeEvaluation: input shape", () => {
  it.each([null, undefined, "text", 42, []])("falls back to a polite retry reply for %j", (raw) => {
    const ev = sanitizeEvaluation(raw);
    expect(ev).toEqual({
      raw_transcript: "",
      word_timings: [],
      corrected_full_sentence: "",
      portuguese_translation: "",
      diff_segments: [],
      teacher_reply: {
        english_text: "Sorry, I didn't catch that. Could you say it again, please?",
        portuguese_translation: "Desculpe, não entendi. Pode repetir, por favor?",
      },
    });
  });

  it("uses the same fallback reply for lang=en (lang only changes the tips)", () => {
    expect(sanitizeEvaluation({}, "en").teacher_reply).toEqual(sanitizeEvaluation({}, "pt").teacher_reply);
  });

  it("trims the teacher reply and keeps it when present", () => {
    const ev = sanitizeEvaluation({ teacher_reply: { english_text: "  Nice!  ", portuguese_translation: " Legal! " } });
    expect(ev.teacher_reply).toEqual({ english_text: "Nice!", portuguese_translation: "Legal!" });
  });
});

describe("sanitizeEvaluation: segments", () => {
  it("turns an unknown type into unchanged and clears its correction", () => {
    expect(segsOf({ diff_segments: [seg("rewrite", "hello", "hi", "Gramática", "why")] })).toEqual([seg("unchanged", "hello")]);
  });

  it("uses corrected as the text of an unchanged segment with no original", () => {
    expect(segsOf({ diff_segments: [seg("unchanged", "", "hello")] })).toEqual([seg("unchanged", "hello")]);
  });

  it("maps an unknown category to Nenhum, then upgrades it by type", () => {
    expect(segsOf({ diff_segments: [seg("substitution", "go", "went", "Bogus")] })[0].error_category).toBe("Gramática");
    expect(segsOf({ diff_segments: [seg("insertion", "", "the", "Nenhum")] })[0].error_category).toBe("Gramática");
    expect(segsOf({ diff_segments: [seg("pronunciation", "tree", "three", "Bogus")] })[0].error_category).toBe("Pronúncia");
  });

  it("forces Pronúncia on pronunciation segments", () => {
    expect(segsOf({ diff_segments: [seg("pronunciation", "tree", "three", "Gramática")] })[0].error_category).toBe("Pronúncia");
  });

  it("keeps a valid category on a substitution", () => {
    expect(segsOf({ diff_segments: [seg("substitution", "big", "huge", "Vocabulário", "x")] })[0]).toEqual(
      seg("substitution", "big", "huge", "Vocabulário", "x"),
    );
  });

  it.each([
    ["week.", "Week?"],
    ["its", "it's"],
    ["Hello, world", "hello world!"],
  ])("demotes an inaudible substitution %j -> %j to unchanged", (original, corrected) => {
    expect(segsOf({ diff_segments: [seg("substitution", original, corrected, "Gramática", "why")] })).toEqual([seg("unchanged", original)]);
  });

  it("keeps a pronunciation segment even when the text only differs in punctuation", () => {
    expect(segsOf({ diff_segments: [seg("pronunciation", "its", "it's", "Pronúncia")] })[0].type).toBe("pronunciation");
  });

  it("forces an insertion's original to empty", () => {
    expect(segsOf({ diff_segments: [seg("insertion", "junk", "the", "Gramática")] })[0]).toMatchObject({ original: "", corrected: "the" });
  });

  it("drops empty and non-object segments", () => {
    const segs = segsOf({ diff_segments: [null, "x", 3, seg("substitution", "", ""), seg("unchanged", "  ", "  "), seg("unchanged", "ok")] });
    expect(segs).toEqual([seg("unchanged", "ok")]);
  });

  it("treats a non-array diff_segments as no segments and falls back to the transcript", () => {
    expect(segsOf({ diff_segments: "nope", raw_transcript: "I am fine" })).toEqual([seg("unchanged", "I am fine")]);
  });
});

describe("sanitizeEvaluation: corrected_full_sentence", () => {
  it("is rebuilt from the segments when missing", () => {
    const ev = sanitizeEvaluation({
      diff_segments: [seg("unchanged", "I"), seg("substitution", "go", "went"), seg("unchanged", "home"), seg("insertion", "", "yesterday")],
    });
    expect(ev.corrected_full_sentence).toBe("I went home yesterday");
  });

  it("falls back to the raw transcript when there is nothing else", () => {
    expect(sanitizeEvaluation({ raw_transcript: "I like it" }).corrected_full_sentence).toBe("I like it");
  });

  it("keeps the model's sentence but strips fillers and stutters, re-capitalizing", () => {
    expect(sanitizeEvaluation({ corrected_full_sentence: "Um the cat is is really really cute ." }).corrected_full_sentence).toBe(
      "The cat is extremely cute.",
    );
  });
});

describe("sanitizeEvaluation: fluency marks", () => {
  it.each(["uh", "um", "uhm", "erm", "hmm", "é", "tipo", "né,"])("marks the filler %j as Fluência", (filler) => {
    const segs = segsOf({ raw_transcript: `I think ${filler} it is` });
    expect(segs).toEqual([
      seg("unchanged", "I think"),
      { ...seg("substitution", filler, "", "Fluência"), explanation_pt: expect.stringContaining("filler") },
      seg("unchanged", "it is"),
    ]);
  });

  it("uses the English tip for lang=en", () => {
    const [mark] = sanitizeEvaluation({ raw_transcript: "um" }, "en").diff_segments;
    expect(mark.explanation_pt).toMatch(/^Filler sound/);
  });

  it("marks an immediate repeat (stutter) as Fluência", () => {
    const segs = segsOf({ raw_transcript: "it's it's fine" });
    expect(segs.map((s) => [s.type, s.original, s.error_category])).toEqual([
      ["unchanged", "it's", "Nenhum"],
      ["substitution", "it's", "Fluência"],
      ["unchanged", "fine", "Nenhum"],
    ]);
    expect(sanitizeEvaluation({ raw_transcript: "it's it's fine" }).corrected_full_sentence).toBe("it's fine");
  });

  it("swaps 'really really' for 'extremely' as Vocabulário", () => {
    const ev = sanitizeEvaluation({ raw_transcript: "it was really really good" });
    expect(ev.diff_segments.map((s) => [s.type, s.original, s.corrected, s.error_category])).toEqual([
      ["unchanged", "it was", "", "Nenhum"],
      ["substitution", "really really", "extremely", "Vocabulário"],
      ["unchanged", "good", "", "Nenhum"],
    ]);
    expect(ev.corrected_full_sentence).toBe("it was extremely good");
  });

  it.each(["I know that that works", "I had had enough"])("leaves the grammatical double in %j alone", (text) => {
    const ev = sanitizeEvaluation({ raw_transcript: text });
    expect(ev.diff_segments).toEqual([seg("unchanged", text)]);
    expect(ev.corrected_full_sentence).toBe(text);
  });

  it("does not touch non-unchanged segments", () => {
    const s = seg("substitution", "um", "a", "Gramática", "x");
    expect(segsOf({ diff_segments: [s] })).toEqual([s]);
  });
});

describe("sanitizeEvaluation: word_timings", () => {
  const timings = (word_timings: unknown) => sanitizeEvaluation({ word_timings }).word_timings;

  it("keeps a valid list, trimming words and skipping empty ones", () => {
    expect(
      timings([
        { word: " I ", start: 0, end: 0.2 },
        { word: "", start: 0.2, end: 0.3 },
        { word: "go", start: "0.3", end: 0.5 },
      ]),
    ).toEqual([
      { word: "I", start: 0, end: 0.2 },
      { word: "go", start: 0.3, end: 0.5 },
    ]);
  });

  it("tolerates a small step back (<= 0.5 s)", () => {
    expect(timings([{ word: "a", start: 1, end: 1.2 }, { word: "b", start: 0.6, end: 0.8 }])).toHaveLength(2);
  });

  it.each([
    ["not an array", { word: "a", start: 0, end: 1 }],
    ["NaN start", [{ word: "a", start: "x", end: 1 }]],
    ["missing end", [{ word: "a", start: 0 }]],
    ["Infinity", [{ word: "a", start: 0, end: Infinity }]],
    ["negative start", [{ word: "a", start: -0.1, end: 1 }]],
    ["end before start", [{ word: "a", start: 1, end: 0.5 }]],
    ["backwards > 0.5 s", [{ word: "a", start: 1, end: 1.2 }, { word: "b", start: 0.4, end: 0.6 }]],
  ])("drops the whole list on %s", (_, v) => {
    expect(timings(v)).toEqual([]);
  });
});

describe("contract: sanitize enums match the Gemini schema", () => {
  const items = (evaluationSchema.properties!.diff_segments.items as Schema).properties!;

  it("DiffType", () => {
    expect(TYPES).toEqual(items.type.enum);
  });

  it("ErrorCategory", () => {
    expect(CATS).toEqual(items.error_category.enum);
  });

  it("every shown category has an i18n label (Nenhum is never shown)", () => {
    for (const c of CATS.filter((c) => c !== "Nenhum")) expect(pt).toHaveProperty([`category.${c}`]);
  });
});
