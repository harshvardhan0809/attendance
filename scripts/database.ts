import fs from "node:fs";
import { parseEnv } from "node:util";
import { migrateDatabase, openDatabase } from "../lib/db/open";

/** The database the app uses: environment first, then .env.local, then the default local file. */
export function databaseSettings() {
  const local: NodeJS.Dict<string> = fs.existsSync(".env.local") ? parseEnv(fs.readFileSync(".env.local", "utf8")) : {};
  const url = process.env.TURSO_DATABASE_URL || local.TURSO_DATABASE_URL;
  if (!url && process.env.VERCEL) throw new Error("TURSO_DATABASE_URL is missing. Connect a Turso database in Vercel.");
  return {
    url: url || "file:./data/attendance.db",
    authToken: process.env.TURSO_AUTH_TOKEN || local.TURSO_AUTH_TOKEN,
  };
}

export async function openMigrated(settings: { url: string; authToken?: string }) {
  const db = await openDatabase(settings);
  await migrateDatabase(db);
  return db;
}

export function run(task: () => Promise<void>) {
  task().catch((error) => {
    console.error(`Failed: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  });
}
