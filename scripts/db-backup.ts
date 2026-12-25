import fs from "node:fs";
import { attendance, employees } from "../lib/db/schema";
import { databaseSettings, openMigrated, run } from "./database";

run(async () => {
  const source = await openMigrated(databaseSettings());
  // One batch is one transaction, so the copy is consistent while the app is in use.
  const [people, marks] = await source.batch([source.select().from(employees), source.select().from(attendance)]);
  fs.mkdirSync("data/backups", { recursive: true, mode: 0o700 });
  const file = `data/backups/attendance-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.db`;
  const target = await openMigrated({ url: `file:${file}` });
  for (let i = 0; i < people.length; i += 500) await target.insert(employees).values(people.slice(i, i + 500));
  for (let i = 0; i < marks.length; i += 500) await target.insert(attendance).values(marks.slice(i, i + 500));
  console.log(`Backup saved: ${file} (${people.length} employees, ${marks.length} marks)`);
});
