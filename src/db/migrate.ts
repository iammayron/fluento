import "server-only";
import path from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "./index";

/** Applies pending drizzle/ migrations. Idempotent; same journal table as `drizzle-kit migrate`. */
export const migrateDb = () => migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
