/** Runs once when the server starts: brings the database schema up to date before any request. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { migrateDb } = await import("@/db/migrate");
  await migrateDb();
}
