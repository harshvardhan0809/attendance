import fs from "node:fs";
import { parseEnv } from "node:util";
import { databaseUrlSchema } from "../lib/env";
import { openDatabase, type Db } from "../lib/db/open";

/** Runs a task on the app's database, with migrations applied. DATABASE_URL comes from the environment or .env.local. */
export async function withDatabase(task: (db: Db) => Promise<void>) {
  try {
    const local: NodeJS.Dict<string> = fs.existsSync(".env.local") ? parseEnv(fs.readFileSync(".env.local", "utf8")) : {};
    const url = databaseUrlSchema.safeParse(process.env.DATABASE_URL || local.DATABASE_URL);
    if (!url.success) throw new Error(`DATABASE_URL ${url.error.issues[0].message}. Add it to .env.local; see README.md.`);
    const database = openDatabase(url.data);
    try {
      await database.migrate();
      await task(database.db);
    } finally {
      await database.close();
    }
  } catch (error) {
    // The driver's own message is the useful one; drizzle wraps it in the SQL text.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
    console.error(`Failed: ${cause instanceof Error ? cause.message || (cause as { code?: string }).code : cause}`);
    process.exitCode = 1;
  }
}
