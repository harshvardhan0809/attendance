import { openDatabase } from "@/lib/db/open";
import { seedEmployees } from "@/lib/db/seed";

export const START = "2026-12-20";

export function seededDb() {
  const db = openDatabase(":memory:");
  seedEmployees(db);
  return db;
}
