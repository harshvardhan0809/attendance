import { migrateDatabase, openDatabase } from "@/lib/db/open";
import { seedEmployees } from "@/lib/db/seed";

export const START = "2026-12-20";

export async function seededDb() {
  const db = await openDatabase({ url: ":memory:" });
  await migrateDatabase(db);
  await seedEmployees(db);
  return db;
}
