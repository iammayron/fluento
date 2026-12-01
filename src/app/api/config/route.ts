import { NextResponse } from "next/server";
import { isCloudConfigured } from "@/lib/tts";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({ cloudTts: isCloudConfigured() });
}
