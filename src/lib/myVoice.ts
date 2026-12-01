"use client";
import { getBlob } from "./audioStore";
import type { PlaySource } from "./ttsClient";
import type { WordTiming } from "./types";
import { decodeTo16k, encodeWav } from "./wav";

const RATE = 16000;
/** Decoded recordings by audio key. WAV (not the original webm) because webm blobs don't seek reliably. */
const cache = new Map<string, Promise<{ url: string; pcm: Float32Array } | null>>();

function load(audioKey: string) {
  let p = cache.get(audioKey);
  if (!p) {
    p = (async () => {
      const blob = await getBlob(audioKey);
      if (!blob) return null;
      const pcm = await decodeTo16k(blob);
      return { pcm, url: URL.createObjectURL(encodeWav(pcm, RATE)) };
    })().catch(() => null);
    cache.set(audioKey, p);
  }
  return p;
}

/** Quietest 20 ms frame between `from` and `to` (seconds): a natural cut point between words. */
function quietest(pcm: Float32Array, from: number, to: number): number {
  const frame = RATE / 50;
  let best = Math.max(0, from), bestEnergy = Infinity;
  for (let t = Math.max(0, from); t <= to; t += 0.01) {
    const i = Math.floor(t * RATE);
    let e = 0;
    for (let k = i; k < Math.min(i + frame, pcm.length); k++) e += pcm[k] * pcm[k];
    if (e < bestEnergy) [bestEnergy, best] = [e, t];
  }
  return best;
}

/**
 * The part of the student's recording where words i0..i1 were said.
 * Gemini's timings are estimates (off by ~0.2-0.5 s), so each edge snaps to the quietest moment nearby.
 */
export async function myVoiceClip(audioKey: string, words: WordTiming[], i0: number, i1: number): Promise<PlaySource | null> {
  const a = await load(audioKey);
  const first = words[i0], last = words[i1];
  if (!a || !first || !last) return null;
  const duration = a.pcm.length / RATE;
  const start = quietest(a.pcm, first.start - 0.35, first.start + 0.15);
  const end = quietest(a.pcm, last.end - 0.15, Math.min(duration, last.end + 0.4));
  return { kind: "url", url: a.url, start, end: Math.max(end, start + 0.25) };
}
