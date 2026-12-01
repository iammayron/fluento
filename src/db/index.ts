import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (see .env.example).");

// One pool per server process; dev hot reload would otherwise open a new one per edit.
const g = globalThis as unknown as { fluentoSql?: ReturnType<typeof postgres> };
const sql = (g.fluentoSql ??= postgres(url, { max: 10 }));

export const db = drizzle(sql, { schema });
export { schema };
