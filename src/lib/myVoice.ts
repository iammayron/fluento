"use client";
import { getBlob } from "./audioStore";
import { clipBounds } from "./clipBounds";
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

/** The part of the student's recording where words i0..i1 were said (edges refined on the audio itself). */
export async function myVoiceClip(audioKey: string, words: WordTiming[], i0: number, i1: number): Promise<PlaySource | null> {
  const a = await load(audioKey);
  if (!a || !words[i0] || !words[i1]) return null;
  return { kind: "url", url: a.url, ...clipBounds(a.pcm, RATE, words, i0, i1) };
}
