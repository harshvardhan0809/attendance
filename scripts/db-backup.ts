import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { databaseFile } from "./database-file";

async function main() {
  const file = databaseFile();
  const directory = path.join(path.dirname(file), "backups");
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const target = path.join(directory, `attendance-${stamp}.db`);
  const db = new Database(file, { fileMustExist: true });
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  // SQLite's own backup is consistent even while the app is running.
  await db.backup(target);
  db.close();
  console.log(`Backup saved: ${target}`);
}

main().catch((error) => {
  console.error(`Backup failed: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
