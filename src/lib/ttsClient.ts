"use client";
import type { TeacherId, TtsProvider } from "@/config/teachers";
import { teacherById, useChat } from "@/store/chat";
import { base64ToBlob, getBlobUrl, saveBlob } from "./audioStore";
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

/** Voice id, so changing a teacher's voice never serves stale cached audio. */
function voiceId(provider: TtsProvider, teacherId: TeacherId) {
  const t = teacherById(teacherId);
  return provider === "kokoro" ? t.localVoice.kokoro : `${t.voice.name}:${t.voice.pitch}`;
}

/** Cache key includes provider + voice, so switching either never serves stale audio. */
async function key(provider: TtsProvider, teacherId: TeacherId, text: string, slow: boolean) {
  return `tts:${provider}:${voiceId(provider, teacherId)}:${slow ? "s" : "n"}:${await sha(text.trim())}`;
}

/** Prime the cache with Cloud audio that already came back from /api/chat-turn. */
export async function primeCloudTts(teacherId: TeacherId, text: string, payload: TtsPayload) {
  if (!payload.audioBase64 || !text.trim()) return;
  await saveBlob(await key("cloud", teacherId, text, false), base64ToBlob(payload.audioBase64, payload.mimeType));
}

let polling = false;
/** Ask the server to download/load Kokoro (no-op if done) and poll progress until it's on disk. */
export async function initKokoro() {
  if (polling) return;
  polling = true;
  const { setKokoro } = useChat.getState();
  try {
    let s = (await fetch("/api/kokoro", { method: "POST" }).then((r) => r.json())) as KokoroStatus;
    setKokoro(s);
    while (!s.downloaded && !s.error) {
      await new Promise((r) => setTimeout(r, 500));
      s = (await fetch("/api/kokoro").then((r) => r.json())) as KokoroStatus;
      setKokoro(s);
    }
  } catch (e) {
    console.warn("[kokoro] status check failed:", e);
  } finally {
    polling = false;
  }
}

/** Same line already being generated (a prefetch, or a double click) -> share that request. */
const inflight = new Map<string, Promise<PlaySource>>();

export async function getTtsSource(teacherId: TeacherId, text: string, slow = false): Promise<PlaySource> {
  const provider = useChat.getState().ttsProvider;

  const k = await key(provider, teacherId, text, slow);
  const hit = await getBlobUrl(k);
  if (hit) return { kind: "url", url: hit };

  let p = inflight.get(k);
  if (!p) {
    p = synthesize(k, provider, teacherId, text, slow).finally(() => inflight.delete(k));
    inflight.set(k, p);
  }
  return p;
}

async function synthesize(k: string, provider: TtsProvider, teacherId: TeacherId, text: string, slow: boolean): Promise<PlaySource> {
  // Kokoro runs on the Next server (model in ./models); Cloud goes to Google. Same route for both.
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ teacherId, text, slow, provider }),
  }).catch(() => null);
  if (!res?.ok) {
    console.warn(`[tts] ${provider} failed, falling back to browser speech`);
    return { kind: "speech", teacherId, text, slow };
  }
  const payload = (await res.json()) as TtsPayload;
  await saveBlob(k, base64ToBlob(payload.audioBase64, payload.mimeType));
  const url = await getBlobUrl(k);
  return url ? { kind: "url", url } : { kind: "speech", teacherId, text, slow };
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
  if (st.ttsProvider === "kokoro" && !st.kokoro?.downloaded) return;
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
