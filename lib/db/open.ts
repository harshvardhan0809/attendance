import fs from "node:fs";
import path from "node:path";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;
export type DatabaseSettings = { url: string; authToken?: string };

export const isLocalUrl = (url: string) => url.startsWith("file:") || url === ":memory:";

/**
 * Opens a local SQLite file, or a hosted Turso database over HTTPS.
 * Each driver is loaded only when needed, so the native one never runs on Vercel.
 */
export async function openDatabase({ url, authToken }: DatabaseSettings): Promise<Db> {
  if (!isLocalUrl(url)) {
    const { drizzle } = await import("drizzle-orm/libsql/web");
    return drizzle({ connection: { url, authToken }, schema });
  }
  if (url.startsWith("file:")) {
    const directory = path.dirname(path.resolve(/* turbopackIgnore: true */ url.slice("file:".length)));
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  }
  const { drizzle } = await import("drizzle-orm/libsql/node");
  const db = drizzle({ connection: { url }, schema });
  await db.run("PRAGMA foreign_keys = ON");
  return db;
}

export const migrateDatabase = (db: Db) => migrate(db, { migrationsFolder: "./drizzle" });
