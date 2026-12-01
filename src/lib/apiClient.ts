"use client";
import { t, tMaybe, type Key } from "@/i18n";

/** fetch -> JSON body; on !ok throws the server's `error` (translated when it is an i18n key) or `fallbackKey`. */
export async function requestJson<T>(url: string, init: RequestInit, fallbackKey: Key): Promise<T> {
  const res = await fetch(url, typeof init.body === "string" ? { ...init, headers: { "Content-Type": "application/json" } } : init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof body.error === "string" && body.error ? tMaybe(body.error) : t(fallbackKey));
  return body as T;
}

/** POST a JSON body (or FormData as is). `init` adds e.g. `signal`. */
export const postJson = <T>(url: string, body: unknown, fallbackKey: Key, init?: RequestInit) =>
  requestJson<T>(url, { ...init, method: "POST", body: body instanceof FormData ? body : JSON.stringify(body) }, fallbackKey);
