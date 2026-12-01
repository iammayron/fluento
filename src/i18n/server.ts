import { en } from "./en";
import { pt, type Key } from "./pt";

/** Server-safe i18n for the public pages (no store, no cookie): language comes from `?lang=`. */
export type PublicLang = "pt" | "en";

/** Anything but "en" (missing, "fr", an array from a repeated param) falls back to pt. */
export const langOf = (v: unknown): PublicLang => (v === "en" ? "en" : "pt");

export function tFor(lang: unknown) {
  const dict: Record<Key, string> = langOf(lang) === "en" ? en : pt;
  return (key: Key, vars?: Record<string, string | number>) => {
    const s = dict[key] ?? pt[key] ?? key;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
  };
}

/** Internal link that keeps the visitor's language: "/terms" or "/terms?lang=en". */
export const hrefFor = (lang: PublicLang) => (path: string) => (lang === "en" ? `${path}?lang=en` : path);
