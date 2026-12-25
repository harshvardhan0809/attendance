import fs from "node:fs";
import readline from "node:readline/promises";
import { exportData, importData, readBackup } from "../lib/db/copy";
import { withDatabase } from "./database";

withDatabase(async (db) => {
  const file = process.argv[2];
  if (!file || !fs.existsSync(file)) throw new Error("Give a backup file: npm run db:restore -- data/backups/<file>.json");
  const backup = readBackup(fs.readFileSync(file, "utf8"));
  const current = await exportData(db);
  const size = (b: typeof backup) => `${b.employees.length} employees and ${b.attendance.length} marks`;

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `The database has ${size(current)}. Replace them with ${size(backup)} from the backup? (y/N) `,
  );
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) return console.log("Nothing was changed.");
  await importData(db, backup);
  console.log("Restored.");
});
