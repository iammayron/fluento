import { NextResponse } from "next/server";
import { kokoroStatus, loadKokoro } from "@/lib/kokoroServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Model download/load status. */
export async function GET() {
  return NextResponse.json(kokoroStatus());
}

/** Starts the download/load in the background (idempotent) and returns the status. */
export async function POST() {
  loadKokoro().catch((e) => console.error("[kokoro]", e));
  return NextResponse.json(kokoroStatus());
}
