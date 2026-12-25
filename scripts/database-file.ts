import fs from "node:fs";
import { parseEnv } from "node:util";

/** The same database file the app uses: environment first, then .env.local, then the default. */
export function databaseFile() {
  const local = fs.existsSync(".env.local") ? parseEnv(fs.readFileSync(".env.local", "utf8")) : {};
  return process.env.DATABASE_FILE || local.DATABASE_FILE || "./data/attendance.db";
}
