"use client";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useChat } from "@/store/chat";

/** The signed-in Google account, as the (app) layout read it from `auth()`. */
export type SessionUser = { name: string; email: string; image: string | null };

const Ctx = createContext<SessionUser | null>(null);

export function SessionUserProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  // Loads the saved prefs (language, devices…) on every (app) page, not only the ones that gate on `hydrated`
  // (profile, memories, Settings from the user menu). hydrate() runs once; pages that need it await the same call.
  useEffect(() => {
    useChat.getState().hydrate().catch((e) => console.error("[state]", e));
  }, []);
  return <Ctx.Provider value={user}>{children}</Ctx.Provider>;
}

/** null outside the (app) layout (e.g. in a test that renders a header on its own). */
export const useSessionUser = () => useContext(Ctx);
