import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { MIGRATIONS, type Db } from "@/lib/db/open";
import * as schema from "@/lib/db/schema";
import { seedEmployees } from "@/lib/db/seed";

export const START = "2026-12-20";

/** An in-memory Postgres with the real migrations and the starting employees. */
export async function seededDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, MIGRATIONS);
  await seedEmployees(db);
  return db;
}
