import "server-only";
import fs from "node:fs";
import path from "node:path";
import { env, pipeline } from "@huggingface/transformers";
import type { WordTiming } from "./types";

/**
 * Local Whisper (word-level timestamps) for "Minha voz": Gemini's word timings drift by a second or more
 * on longer answers; Whisper's cross-attention timestamps land within ~0.1-0.2 s. Runs on the CPU, model in ./models.
 * fp32 encoder (timing accuracy) + 8-bit decoder: ~136 MB.
 */
const MODEL_ID = "onnx-community/whisper-base.en_timestamped";
const CACHE_DIR = path.join(process.cwd(), "models");
// Written only after a full load (a file on disk alone may be a partial download from a killed server).
const READY_MARK = path.join(CACHE_DIR, ".whisper-ready");
env.cacheDir = CACHE_DIR;

type Asr = (audio: Float32Array, opts: Record<string, unknown>) => Promise<{ chunks?: { text: string; timestamp: [number, number | null] }[] }>;
type State = { asr: Promise<Asr> | null; files: Map<string, { loaded: number; total: number }>; error: string | null };
// On globalThis so Next dev hot reloads don't start a second download.
const g = globalThis as typeof globalThis & { __whisper?: State };
const state = (g.__whisper ??= { asr: null, files: new Map(), error: null });

export function whisperStatus() {
  let loaded = 0, total = 0;
  state.files.forEach((f) => { loaded += f.loaded; total += f.total; });
  return { downloaded: fs.existsSync(READY_MARK), loaded, total, error: state.error };
}

/** Downloads (first run) and loads the model once. Safe to call repeatedly. */
export function loadWhisper(): Promise<Asr> {
  state.asr ??= (async () => {
    state.error = null;
    state.files.clear();
    if (!fs.existsSync(READY_MARK)) await fs.promises.rm(path.join(CACHE_DIR, MODEL_ID), { recursive: true, force: true });
    const asr = await pipeline("automatic-speech-recognition", MODEL_ID, {
      dtype: { encoder_model: "fp32", decoder_model_merged: "q8" },
      device: "cpu",
      progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === "progress" && p.file && p.total) state.files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
      },
    } as Record<string, unknown>);
    await fs.promises.writeFile(READY_MARK, "");
    return asr as unknown as Asr;
  })().catch((e) => {
    state.asr = null;
    state.error = e instanceof Error ? e.message : String(e);
    throw e;
  });
  return state.asr;
}

/** 16-bit PCM WAV (what the client uploads: 16 kHz mono) -> Float32 samples. null if it isn't that format. */
function wavToFloat32(buf: Buffer): Float32Array | null {
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") return null;
  let off = 12, rate = 0, bits = 0, channels = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") {
      channels = buf.readUInt16LE(off + 10);
      rate = buf.readUInt32LE(off + 12);
      bits = buf.readUInt16LE(off + 22);
    } else if (id === "data") {
      if (rate !== 16000 || bits !== 16 || channels !== 1) return null;
      const n = Math.floor(Math.min(size, buf.length - off - 8) / 2);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(off + 8 + i * 2) / 32768;
      return out;
    }
    off += 8 + size + (size % 2);
  }
  return null;
}

/** When each word was said in the recording, measured by Whisper. [] when the audio can't be read. */
export async function whisperWordTimings(wav: Buffer): Promise<WordTiming[]> {
  const audio = wavToFloat32(wav);
  if (!audio) return [];
  const asr = await loadWhisper();
  const out = await asr(audio, { return_timestamps: "word", chunk_length_s: 30 });
  return (out.chunks ?? [])
    .map((c) => ({ word: c.text.trim(), start: c.timestamp[0], end: c.timestamp[1] ?? c.timestamp[0] + 0.3 }))
    .filter((w) => w.word && Number.isFinite(w.start));
}
