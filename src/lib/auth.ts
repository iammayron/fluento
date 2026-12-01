import "server-only";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";

/** Google login, sessions stored in Postgres (the cookie holds only the session token). Reads AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET. */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens }),
  providers: [Google],
  session: { strategy: "database" },
  // Errors land on our login page (message + retry) instead of Auth.js's bare "Server error" page.
  pages: { signIn: "/login", error: "/login" },
  logger: {
    // InvalidCheck hides why a check cookie failed (expired vs wrong key vs damaged); log the cause's type and message, never values.
    error(error) {
      const cause = (error as { cause?: { err?: Error } & Error }).cause;
      const inner = cause?.err ?? cause;
      console.error(`[auth][error] ${error.name}: ${error.message}`, inner ? `| cause: ${inner.name}: ${inner.message}` : "");
    },
  },
  callbacks: {
    // Database sessions don't put the id on session.user by default.
    session: ({ session, user }) => ({ ...session, user: { ...session.user, id: user.id } }),
  },
});
