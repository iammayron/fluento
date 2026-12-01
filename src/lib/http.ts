import "server-only";
import { NextResponse } from "next/server";
import { isLevel, type Level } from "@/config/teachers";

/** Upload cap for any recording (chat turn, voice note, placement answer). */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** JSON body, or {} when it is missing or malformed (the route's own checks then reject it). */
export const readJson = async <T = Record<string, unknown>>(req: Request): Promise<Partial<T>> =>
  ((await req.json().catch(() => null)) ?? {}) as Partial<T>;

/** Trimmed string capped at `max` chars; "" for anything that isn't a string. */
export const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const levelOr = (v: unknown): Level => (isLevel(v) ? v : "intermediate");

export type Audio = { data: Buffer; mimeType: string };

/** A recording from a form field: 400 when missing/empty, 413 when over MAX_AUDIO_BYTES. */
export async function readAudio(form: FormData, field: string, messages = { missing: "Áudio ausente.", tooBig: "Áudio muito longo." }): Promise<Audio | { error: string; status: 400 | 413 }> {
  const v = form.get(field);
  if (!(v instanceof Blob) || v.size === 0) return { error: messages.missing, status: 400 };
  if (v.size > MAX_AUDIO_BYTES) return { error: messages.tooBig, status: 413 };
  return { data: Buffer.from(await v.arrayBuffer()), mimeType: v.type || "audio/wav" };
}

/** Wraps a route handler: anything it throws is logged and becomes `{ error: message }` 500, never the raw exception. */
export function withErrors<A extends unknown[]>(tag: string, message: string, handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      console.error(`[${tag}]`, e);
      // gemini.ts AiUnavailableError (matched by name: http must not import the Gemini client).
      if ((e as Error)?.name === "AiUnavailableError") return fail("ai.unavailable", 503);
      return fail(message, 500);
    }
  };
}

/** The signed-in user's id, or a 401 response to return as-is. Every per-user route starts with this. */
export async function requireUser(): Promise<{ userId: string } | Response> {
  // Lazy import keeps auth (and the DB pool) out of routes that never call this, and out of unit tests.
  const { auth } = await import("@/lib/auth");
  const id = (await auth())?.user?.id;
  return id ? { userId: id } : fail("Faça login para continuar.", 401);
}
