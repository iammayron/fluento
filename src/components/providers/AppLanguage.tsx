"use client";
import { useEffect } from "react";
import { useChat } from "@/store/chat";

/** Keeps <html lang> in sync with the app language. (The API routes read prefs.uiLang from the DB for the AI's explanations.) */
export function AppLanguage() {
  const lang = useChat((s) => s.uiLang);
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "pt-BR";
  }, [lang]);
  return null;
}
