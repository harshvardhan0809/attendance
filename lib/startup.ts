import { getDb } from "./db";
import { EnvError, getEnv } from "./env";

/** Stops the server before it serves anything if env or the database is unusable. */
export function checkStartup() {
  try {
    getEnv();
    getDb();
  } catch (error) {
    console.error(error instanceof EnvError ? `\n${error.message}\n` : error);
    process.exit(1);
  }
}
