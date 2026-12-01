"use client";
import { useChat } from "@/store/chat";

const CANDIDATES = [
  "audio/webm;codecs=opus", // Chrome, Edge, Firefox, Android
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2", // Safari / iOS
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t));
}

export interface RecordingResult {
  blob: Blob;
  durationMs: number;
  mimeType: string;
}

/**
 * Opening the mic (getUserMedia) takes ~0.5-1s, so the stream stays open for a minute after each
 * recording: the next answer starts instantly. Chrome shows its mic indicator during that minute.
 */
const KEEP_WARM_MS = 60_000;
let shared: MediaStream | null = null;
let sharedFor = ""; // the mic the warm stream was opened with ("" = system default)
let releaseTimer: ReturnType<typeof setTimeout> | undefined;
let ctx: AudioContext | null = null;

async function warmStream(): Promise<MediaStream> {
  clearTimeout(releaseTimer);
  const micId = useChat.getState().micId;
  if (shared && sharedFor === micId && shared.getAudioTracks().some((t) => t.readyState === "live")) return shared;
  shared?.getTracks().forEach((t) => t.stop()); // the student picked another mic
  const base = { echoCancellation: true, noiseSuppression: true, channelCount: 1 };
  try {
    shared = await navigator.mediaDevices.getUserMedia({ audio: micId ? { ...base, deviceId: { exact: micId } } : base });
  } catch (e) {
    // The chosen mic was unplugged: fall back to the system default rather than failing the recording.
    if (!micId || !(e instanceof DOMException) || (e.name !== "OverconstrainedError" && e.name !== "NotFoundError")) throw e;
    shared = await navigator.mediaDevices.getUserMedia({ audio: base });
  }
  sharedFor = micId;
  return shared;
}

function releaseLater() {
  clearTimeout(releaseTimer);
  releaseTimer = setTimeout(() => {
    shared?.getTracks().forEach((t) => t.stop());
    shared = null;
  }, KEEP_WARM_MS);
}

function sharedContext(): AudioContext {
  const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx ??= new AC();
  return ctx;
}

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  analyser: AnalyserNode | null = null;

  static supported() {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  }

  async start() {
    this.stream = await warmStream();
    const mimeType = pickMimeType();
    this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (e) => e.data.size > 0 && this.chunks.push(e.data);

    this.ctx = sharedContext();
    if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => {});
    this.source = this.ctx.createMediaStreamSource(this.stream);
    const src = this.source;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.75;
    src.connect(this.analyser);

    this.startedAt = performance.now();
    this.recorder.start(250);
  }

  stop(): Promise<RecordingResult> {
    return new Promise((resolve, reject) => {
      const rec = this.recorder;
      if (!rec) return reject(new Error("not recording"));
      rec.onstop = () => {
        const mimeType = rec.mimeType || pickMimeType() || "audio/webm";
        const blob = new Blob(this.chunks, { type: mimeType });
        const durationMs = performance.now() - this.startedAt;
        this.cleanup();
        resolve({ blob, durationMs, mimeType });
      };
      rec.state !== "inactive" ? rec.stop() : rec.onstop?.(new Event("stop"));
    });
  }

  cancel() {
    const rec = this.recorder;
    if (rec && rec.state !== "inactive") {
      rec.onstop = null;
      rec.stop();
    }
    this.cleanup();
  }

  private cleanup() {
    // The mic stream and AudioContext are shared and kept warm (see warmStream), so only detach this recording.
    this.source?.disconnect();
    this.source = null;
    releaseLater();
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.recorder = null;
  }
}
