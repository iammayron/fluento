import type { WordTiming } from "./types";

const FRAME = 0.01; // 10 ms energy frames

/** Mean energy per 10 ms frame. */
function energies(pcm: Float32Array, rate: number): Float32Array {
  const size = Math.round(rate * FRAME);
  const out = new Float32Array(Math.floor(pcm.length / size));
  for (let f = 0; f < out.length; f++) {
    let e = 0;
    for (let k = f * size; k < (f + 1) * size; k++) e += pcm[k] * pcm[k];
    out[f] = e / size;
  }
  return out;
}

/**
 * Where words i0..i1 really are in the recording (seconds).
 * Word timestamps (Whisper or Gemini) are close but not exact: Whisper counts a pause as part of the
 * next word, Gemini drifts. So inside each word's window we look for the actual sound: the clip starts
 * just before the first loud frame and ends just after the last one, never running into the next word.
 */
export function clipBounds(pcm: Float32Array, rate: number, words: WordTiming[], i0: number, i1: number): { start: number; end: number } {
  const e = energies(pcm, rate);
  const duration = pcm.length / rate;
  // "Loud" = clearly above the quiet floor of this recording.
  const sorted = Array.from(e).sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const peak = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const loud = floor + (peak - floor) * 0.08;
  const frame = (t: number) => Math.max(0, Math.min(e.length - 1, Math.floor(t / FRAME)));

  const first = words[i0], last = words[i1];
  const prevEnd = words[i0 - 1]?.end ?? 0;
  const nextStart = words[i1 + 1]?.start ?? duration;

  // Start: first loud frame from a little before the word's start until its end.
  let start = Math.max(prevEnd, first.start - 0.15);
  for (let f = frame(start); f <= frame(first.end); f++) {
    if (e[f] > loud) {
      start = f * FRAME;
      break;
    }
  }
  // End: last loud frame up to a little after the word's end, but not into the next word.
  const limit = Math.min(duration, Math.max(last.end + 0.25, last.start + 0.1), nextStart + 0.05);
  let end = last.end;
  for (let f = frame(limit); f >= frame(last.start); f--) {
    if (e[f] > loud) {
      end = (f + 1) * FRAME;
      break;
    }
  }
  start = Math.max(0, start - 0.06); // a breath of lead-in so the first consonant isn't clipped
  end = Math.min(duration, end + 0.08);
  return { start, end: Math.max(end, start + 0.2) };
}
