"use client";
import { createContext, useContext, type ReactNode } from "react";

/** The signed-in Google account, as the (app) layout read it from `auth()`. */
export type SessionUser = { name: string; email: string; image: string | null };

const Ctx = createContext<SessionUser | null>(null);

export function SessionUserProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  return <Ctx.Provider value={user}>{children}</Ctx.Provider>;
}

/** null outside the (app) layout (e.g. in a test that renders a header on its own). */
export const useSessionUser = () => useContext(Ctx);
