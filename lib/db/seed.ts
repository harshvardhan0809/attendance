import type { Db } from "./open";
import { employees } from "./schema";

export const SEED_NAMES = ["Sandeep", "Sushil", "Atul", "Satender", "Sonu"];

/**
 * Adds the starting employees only while the table is empty, so running it
 * again never duplicates anyone, even after a rename. Returns how many it added.
 */
export async function seedEmployees(db: Db) {
  if ((await db.select({ id: employees.id }).from(employees).limit(1)).length > 0) return 0;
  await db.insert(employees).values(SEED_NAMES.map((name, i) => ({ name, sortOrder: i + 1 })));
  return SEED_NAMES.length;
}
