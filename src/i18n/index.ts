"use client";
import { useChat } from "@/store/chat";
import { en } from "./en";
import { pt, type Key } from "./pt";

export type UiLang = "pt" | "en";
export type { Key };
export const UI_LANGS: { id: UiLang; label: string }[] = [
  { id: "pt", label: "Português (Brasil)" },
  { id: "en", label: "English" },
];
const dicts: Record<UiLang, Record<Key, string>> = { pt, en };

/** "Olá, {name}" + { name: "Ana" } -> "Olá, Ana". */
function format(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Never throws: a key missing from both dictionaries renders as the key itself (easy to spot, no crash). */
const lookup = (lang: UiLang, key: Key): string => dicts[lang][key] ?? pt[key] ?? key;

export type T = (key: Key, vars?: Record<string, string | number>) => string;

/** Translate outside React (lib code, event handlers). */
export const t: T = (key, vars) => format(lookup(useChat.getState().uiLang, key), vars);

/** Translate inside components; re-renders when the app language changes. */
export function useT(): T {
  const lang = useChat((s) => s.uiLang);
  return (key, vars) => format(lookup(lang, key), vars);
}

/** Server errors may come back as dictionary keys (e.g. teacher validation): translate those, show the rest as is. */
export const tMaybe = (msg: string) => (msg in pt ? t(msg as Key) : msg);
