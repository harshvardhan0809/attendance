import fs from "node:fs";
import { exportData } from "../lib/db/copy";
import { withDatabase } from "./database";

withDatabase(async (db) => {
  const backup = await exportData(db);
  fs.mkdirSync("data/backups", { recursive: true, mode: 0o700 });
  const file = `data/backups/attendance-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
  fs.writeFileSync(file, JSON.stringify(backup, null, 2), { mode: 0o600, flag: "wx" });
  console.log(`Backup saved: ${file} (${backup.employees.length} employees, ${backup.attendance.length} marks)`);
});
