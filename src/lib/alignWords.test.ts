import { describe, expect, it } from "vitest";
import { alignWords } from "./alignWords";

describe("alignWords", () => {
  it("returns no timings when there are none", () => {
    expect(alignWords(["a", "b"], [])).toEqual([undefined, undefined]);
  });

  it("matches ignoring case and punctuation", () => {
    expect(alignWords(["Well,", "I", "SEE."], ["well", "i", "see"])).toEqual([0, 1, 2]);
  });

  it("leaves an extra shown word without a timing instead of stealing the next slot", () => {
    expect(alignWords(["I", "really", "like", "it"], ["I", "like", "it"])).toEqual([0, undefined, 1, 2]);
  });

  it("skips a timed word that isn't shown and re-syncs", () => {
    expect(alignWords(["I", "like", "it"], ["I", "um", "like", "it"])).toEqual([0, 2, 3]);
  });

  it("gives a misheard word the next position", () => {
    expect(alignWords(["Wow", "that's", "great"], ["Well", "that's", "great"])).toEqual([0, 1, 2]);
  });

  it("only looks 4 timings ahead", () => {
    // "x" is 5 slots away: not found, so it takes the next position (0).
    expect(alignWords(["x"], ["a", "b", "c", "d", "x"])).toEqual([0]);
  });

  it("runs out of timings gracefully", () => {
    expect(alignWords(["a", "b", "c"], ["a"])).toEqual([0, undefined, undefined]);
  });
});
