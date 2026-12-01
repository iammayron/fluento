"use server";
import { signOut } from "@/lib/auth";

/** Ends the session (deletes its row) and sends the browser to the landing page. */
export async function logout() {
  await signOut({ redirectTo: "/" });
}
