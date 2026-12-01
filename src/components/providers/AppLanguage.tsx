"use client";
import { useEffect } from "react";
import { useChat } from "@/store/chat";

/**
 * Keeps <html lang> and the `fala-lang` cookie in sync with the app language.
 * The API routes read the cookie, so AI explanations come back in the same language without extra params.
 */
export function AppLanguage() {
  const lang = useChat((s) => s.uiLang);
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "pt-BR";
    document.cookie = `fala-lang=${lang}; path=/; max-age=31536000; samesite=lax`;
  }, [lang]);
  return null;
}
