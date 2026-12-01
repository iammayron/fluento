import { describe, expect, it } from "vitest";
import { clipBounds } from "./clipBounds";

const RATE = 16000;
/** 3 s of silence with 440 Hz bursts at 1.0–1.5 s and 2.0–2.5 s. */
const pcm = new Float32Array(3 * RATE);
for (const [a, b] of [[1, 1.5], [2, 2.5]]) {
  for (let i = a * RATE; i < b * RATE; i++) pcm[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / RATE);
}

const close = (r: { start: number; end: number }, start: number, end: number) => {
  expect(r.start).toBeCloseTo(start, 5);
  expect(r.end).toBeCloseTo(end, 5);
};

describe("clipBounds", () => {
  it("snaps loose timings to the real sound, plus lead-in and tail", () => {
    const words = [{ word: "hello", start: 0.9, end: 1.6 }, { word: "there", start: 1.9, end: 2.6 }];
    close(clipBounds(pcm, RATE, words, 0, 0), 1.0 - 0.06, 1.5 + 0.08);
  });

  it("skips the pause Whisper counts as part of the next word", () => {
    const words = [{ word: "hello", start: 1.0, end: 1.55 }, { word: "there", start: 1.6, end: 2.4 }];
    close(clipBounds(pcm, RATE, words, 1, 1), 2.0 - 0.06, 2.5 + 0.08);
  });

  it("spans several words", () => {
    const words = [{ word: "hello", start: 0.9, end: 1.6 }, { word: "there", start: 1.9, end: 2.4 }];
    close(clipBounds(pcm, RATE, words, 0, 1), 0.94, 2.58);
  });

  it("does not run into the next word", () => {
    // The word's window ends at 1.2, the next word starts at 1.3: the end is capped near 1.35 although the burst goes on.
    const words = [{ word: "a", start: 1.0, end: 1.2 }, { word: "b", start: 1.3, end: 1.5 }];
    const r = clipBounds(pcm, RATE, words, 0, 0);
    expect(r.end).toBeLessThanOrEqual(1.3 + 0.05 + 0.01 + 0.08 + 1e-9);
  });

  it("keeps the given timing (padded) when the window is silent", () => {
    // start: 0.2 - 0.15 lead window - 0.06 lead-in, floored at 0; end: 0.25 + 0.08 tail.
    close(clipBounds(pcm, RATE, [{ word: "x", start: 0.2, end: 0.25 }], 0, 0), 0, 0.33);
  });

  it("stays inside the recording", () => {
    const r = clipBounds(pcm, RATE, [{ word: "x", start: 2.9, end: 3.0 }], 0, 0);
    expect(r.end).toBeLessThanOrEqual(3);
  });
});
