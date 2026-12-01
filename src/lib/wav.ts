"use client";

/**
 * Decodes whatever MediaRecorder produced (webm/opus, mp4/aac...) and re-encodes
 * it as 16 kHz mono PCM WAV, a format Gemini always accepts. This removes every
 * browser codec mismatch from the server path. Falls back to the original blob.
 */
export async function toGeminiAudio(blob: Blob): Promise<Blob> {
  try {
    return encodeWav(await decodeTo16k(blob), 16000);
  } catch {
    return blob;
  }
}

/** Decodes any recording to 16 kHz mono PCM (also used to cut "Minha voz" clips). */
export async function decodeTo16k(blob: Blob): Promise<Float32Array> {
  const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  const data = await blob.arrayBuffer();
  const decoded: AudioBuffer = await new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(data, resolve, reject);
    p?.then?.(resolve, reject);
  });
  ctx.close().catch(() => {});

  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  return (await offline.startRendering()).getChannelData(0);
}

export function encodeWav(samples: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}
