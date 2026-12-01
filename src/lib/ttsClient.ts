"use client";
import type { Teacher, TeacherId } from "@/config/teachers";
import { teacherById, useChat } from "@/store/chat";
import { base64ToBlob } from "./audioStore";
import type { KokoroStatus, TtsPayload } from "./types";

/** What the player should play: a ready audio URL, or live browser speech. */
export type PlaySource =
  | { kind: "url"; url: string; /** Play only this part (seconds), e.g. a few words of the student's recording. */ start?: number; end?: number }
  | { kind: "speech"; teacherId: TeacherId; text: string; slow: boolean };

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Cache key includes the voice, so changing a teacher's voice never serves stale audio. */
async function key(teacherId: TeacherId, text: string, slow: boolean) {
  return `${teacherById(teacherId).localVoice.kokoro}:${slow ? "s" : "n"}:${await sha(text.trim())}`;
}

/** Kokoro audio from /api/tts for a saved teacher (`teacherId`) or the editor's unsaved `draft`. Throws on failure. */
export async function fetchTts(body: { teacherId?: TeacherId; draft?: Teacher; text: string; slow?: boolean }): Promise<Blob> {
  const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`tts ${res.status}`);
  const p = (await res.json()) as TtsPayload;
  return base64ToBlob(p.audioBase64, p.mimeType);
}

async function status(init?: RequestInit): Promise<KokoroStatus> {
  const res = await fetch("/api/kokoro", init);
  if (!res.ok) throw new Error(`kokoro ${res.status}`);
  return res.json();
}

let polling = false;
/** Ask the server to download/load Kokoro (no-op if done) and poll progress until it's on disk. */
export async function initKokoro() {
  if (polling) return;
  polling = true;
  const { setKokoro } = useChat.getState();
  try {
    let s = await status({ method: "POST" });
    setKokoro(s);
    while (!s.downloaded && !s.error) {
      await new Promise((r) => setTimeout(r, 500));
      s = await status();
      setKokoro(s);
    }
  } catch (e) {
    console.warn("[kokoro] status check failed:", e);
  } finally {
    polling = false;
  }
}

/** Object URLs of lines already fetched this page load (the server caches the audio itself in S3). */
const urls = new Map<string, string>();

/** Same line already being generated (a prefetch, or a double click) -> share that request. */
const inflight = new Map<string, Promise<PlaySource>>();

export async function getTtsSource(teacherId: TeacherId, text: string, slow = false): Promise<PlaySource> {
  const k = await key(teacherId, text, slow);
  const hit = urls.get(k);
  if (hit) return { kind: "url", url: hit };

  let p = inflight.get(k);
  if (!p) {
    p = synthesize(k, teacherId, text, slow).finally(() => inflight.delete(k));
    inflight.set(k, p);
  }
  return p;
}

async function synthesize(k: string, teacherId: TeacherId, text: string, slow: boolean): Promise<PlaySource> {
  // Kokoro runs on the Next server (model in ./models).
  const blob = await fetchTts({ teacherId, text, slow }).catch((e) => {
    console.warn("[tts] kokoro failed, falling back to browser speech", e);
    return null;
  });
  if (!blob) return { kind: "speech", teacherId, text, slow };
  const url = URL.createObjectURL(blob);
  urls.set(k, url);
  return { kind: "url", url };
}

/**
 * Generates lines the student will probably play next, so the first play is instant.
 * One at a time, so background work never competes with what the student actually clicked.
 * Skipped until Kokoro is on disk (a request would otherwise wait for the whole download).
 */
const queue: { teacherId: TeacherId; text: string }[] = [];
let draining = false;

/** `first`: jump the queue (e.g. the placement question about to be shown). */
export function prefetchTts(teacherId: TeacherId, texts: string[], { first = false } = {}) {
  const st = useChat.getState();
  if (!st.kokoro?.downloaded) return;
  const items = texts.filter((t) => t.trim()).map((text) => ({ teacherId, text }));
  if (first) queue.unshift(...items);
  else queue.push(...items);
  if (!draining) void drain();
}

async function drain() {
  draining = true;
  while (queue.length) {
    const { teacherId, text } = queue.shift()!;
    await getTtsSource(teacherId, text).catch(() => {});
  }
  draining = false;
}
