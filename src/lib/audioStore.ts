"use client";

/** The student's recordings, kept in S3 behind /api/recordings/<msgId>. Cached in memory for this page load. */
const memory = new Map<string, Blob>();
const urls = new Map<string, string>();
const url = (key: string) => `/api/recordings/${encodeURIComponent(key)}`;

/** Keeps the blob for replay right away, then uploads it. Throws when the upload fails. */
export async function saveBlob(key: string, blob: Blob): Promise<void> {
  memory.set(key, blob);
  const res = await fetch(url(key), { method: "PUT", body: blob, headers: { "Content-Type": blob.type || "application/octet-stream" } });
  if (!res.ok) throw new Error(`recording upload ${res.status}`);
}

export async function getBlob(key: string): Promise<Blob | null> {
  const m = memory.get(key);
  if (m) return m;
  const res = await fetch(url(key)).catch(() => null);
  if (!res?.ok) return null;
  const b = await res.blob();
  memory.set(key, b);
  return b;
}

export async function getBlobUrl(key: string): Promise<string | null> {
  const cached = urls.get(key);
  if (cached) return cached;
  const blob = await getBlob(key);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(key, u);
  return u;
}

export function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
