import { getDb } from "./db";
import { isLocalUrl, migrateDatabase } from "./db/open";
import { EnvError, getEnv } from "./env";

/** Stops the server before it serves anything if env or the local database is unusable. */
export async function checkStartup() {
  try {
    // A hosted database is migrated once per deploy instead, by the Vercel build command.
    if (isLocalUrl(getEnv().database.url)) await migrateDatabase(await getDb());
  } catch (error) {
    console.error(error instanceof EnvError ? `\n${error.message}\n` : error);
    process.exit(1);
  }
}
