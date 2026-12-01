import { NextResponse } from "next/server";
import { kokoroStatus, loadKokoro } from "@/lib/kokoroServer";
import { requireUser } from "@/lib/http";
import type { KokoroStatus } from "@/lib/types";
import { loadWhisper, whisperStatus } from "@/lib/whisperServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Combined status of the required local models: Kokoro (voices) + Whisper (word timing). */
function status(): KokoroStatus {
  const k = kokoroStatus();
  const w = whisperStatus();
  const loaded = k.loaded + w.loaded;
  const total = k.total + w.total;
  return {
    downloaded: k.downloaded && w.downloaded,
    pct: total ? Math.min(99, Math.round((loaded / total) * 100)) : 0,
    loaded,
    total,
    error: k.error || w.error,
    parts: [
      { id: "kokoro", downloaded: k.downloaded, loaded: k.loaded, total: k.total },
      { id: "whisper", downloaded: w.downloaded, loaded: w.loaded, total: w.total },
    ],
  };
}

export async function GET() {
  const u = await requireUser();
  if (u instanceof Response) return u;
  return NextResponse.json(status());
}

/** Starts downloading/loading both models in the background (idempotent) and returns the status. */
export async function POST() {
  const u = await requireUser();
  if (u instanceof Response) return u;
  loadKokoro().catch((e) => console.error("[kokoro]", e));
  loadWhisper().catch((e) => console.error("[whisper]", e));
  return NextResponse.json(status());
}
