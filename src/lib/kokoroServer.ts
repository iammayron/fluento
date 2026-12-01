import "server-only";
import fs from "node:fs";
import path from "node:path";
import { env } from "@huggingface/transformers";
import { KokoroTTS, type GenerateOptions } from "kokoro-js";
import type { Teacher } from "@/config/teachers";
import type { KokoroStatus, TtsPayload } from "./types";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const CACHE_DIR = path.join(process.cwd(), "models");
// Written only after a full load. transformers.js streams straight into the cache file,
// so a file on disk alone may be a partial download from a killed server.
const READY_MARK = path.join(CACHE_DIR, ".kokoro-ready");
env.cacheDir = CACHE_DIR;

type State = { model: Promise<KokoroTTS> | null; files: Map<string, { loaded: number; total: number }>; error: string | null };
// On globalThis so Next dev hot reloads don't start a second download.
const g = globalThis as typeof globalThis & { __kokoro?: State };
const state = (g.__kokoro ??= { model: null, files: new Map(), error: null });

export function kokoroStatus(): KokoroStatus {
  let loaded = 0, total = 0;
  state.files.forEach((f) => { loaded += f.loaded; total += f.total; });
  return {
    downloaded: fs.existsSync(READY_MARK),
    pct: total ? Math.min(99, Math.round((loaded / total) * 100)) : 0,
    loaded,
    total,
    error: state.error,
  };
}

/** Downloads (first run) and loads the model once. Safe to call repeatedly. */
export function loadKokoro(): Promise<KokoroTTS> {
  state.model ??= (async () => {
    state.error = null;
    state.files.clear();
    if (!fs.existsSync(READY_MARK)) await fs.promises.rm(path.join(CACHE_DIR, MODEL_ID), { recursive: true, force: true });
    const tts = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: "fp32",
      device: "cpu",
      progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === "progress" && p.file && p.total) state.files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
      },
    });
    await fs.promises.writeFile(READY_MARK, "");
    return tts;
  })().catch((e) => {
    state.model = null;
    state.error = e instanceof Error ? e.message : String(e);
    throw e;
  });
  return state.model;
}

export async function kokoroSynthesize(teacher: Teacher, text: string, slow: boolean): Promise<TtsPayload> {
  const tts = await loadKokoro();
  const speed = slow ? 0.85 : 1; // speed is a global playback setting, not per teacher
  const audio = await tts.generate(text, { voice: teacher.localVoice.kokoro as NonNullable<GenerateOptions["voice"]>, speed });
  return { audioBase64: Buffer.from(audio.toWav()).toString("base64"), mimeType: "audio/wav" };
}
