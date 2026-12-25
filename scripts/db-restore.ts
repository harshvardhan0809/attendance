import fs from "node:fs";
import readline from "node:readline/promises";
import { attendance, employees } from "../lib/db/schema";
import { isLocalUrl } from "../lib/db/open";
import { databaseSettings, openMigrated, run } from "./database";

const chunks = <T>(rows: T[]) => Array.from({ length: Math.ceil(rows.length / 500) }, (_, i) => rows.slice(i * 500, i * 500 + 500));

run(async () => {
  const file = process.argv[2];
  if (!file || !fs.existsSync(file)) throw new Error("Give a backup file: npm run db:restore -- data/backups/<file>.db");
  const settings = databaseSettings();
  const source = await openMigrated({ url: `file:${file}` });
  const target = await openMigrated(settings);
  const [people, marks] = await source.batch([source.select().from(employees), source.select().from(attendance)]);

  const where = isLocalUrl(settings.url) ? "the local database" : `the hosted database ${new URL(settings.url).host}`;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `Replace everything in ${where} with ${people.length} employees and ${marks.length} marks? (y/N) `,
  );
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) return console.log("Nothing was changed.");

  // One batch is one transaction: if any part fails, the old data stays.
  await target.batch([
    target.delete(attendance),
    target.delete(employees),
    ...chunks(people).map((rows) => target.insert(employees).values(rows)),
    ...chunks(marks).map((rows) => target.insert(attendance).values(rows)),
  ]);
  console.log("Restored.");
});
