import { describe, expect, it } from "vitest";
import { CEFRS, PLACEMENT_QUESTIONS, cefrToLevel } from "./placement";

describe("cefrToLevel", () => {
  it.each([
    ["A1", "beginner"],
    ["A2", "beginner"],
    ["B1", "intermediate"],
    ["B2", "intermediate"],
    ["C1", "advanced"],
    ["C2", "advanced"],
  ] as const)("%s -> %s", (c, level) => {
    expect(cefrToLevel(c)).toBe(level);
  });
});

describe("PLACEMENT_QUESTIONS", () => {
  it("has 10 questions, 2 per band A1–C1, getting harder", () => {
    expect(PLACEMENT_QUESTIONS).toHaveLength(10);
    expect(PLACEMENT_QUESTIONS.map((q) => q.target)).toEqual(["A1", "A1", "A2", "A2", "B1", "B1", "B2", "B2", "C1", "C1"]);
    for (const q of PLACEMENT_QUESTIONS) expect(CEFRS).toContain(q.target);
  });

  it("has English and Portuguese text for each", () => {
    for (const q of PLACEMENT_QUESTIONS) {
      expect(q.en.trim()).not.toBe("");
      expect(q.pt.trim()).not.toBe("");
    }
  });
});
