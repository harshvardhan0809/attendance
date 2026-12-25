import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

/** Any Postgres driver: postgres.js in the app, PGlite in the tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MIGRATIONS = { migrationsFolder: "./drizzle" };

export function openDatabase(url: string) {
  const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  const client = postgres(url, {
    ssl: local ? false : "require",
    // Supabase's transaction pooler does not support prepared statements.
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });
  const db = drizzle(client, { schema });
  return { db, migrate: () => migrate(db, MIGRATIONS), close: () => client.end() };
}
