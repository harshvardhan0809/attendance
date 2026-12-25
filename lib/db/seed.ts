import type { Db } from "./open";
import { employees } from "./schema";

export const SEED_NAMES = ["Sandeep", "Sushil", "Atul", "Satender", "Sonu"];

/**
 * Adds the starting employees only while the table is empty, so running it
 * again never duplicates anyone, even after a rename. Returns how many it added.
 */
export function seedEmployees(db: Db) {
  return db.transaction((tx) => {
    if (tx.select({ id: employees.id }).from(employees).limit(1).get()) return 0;
    tx.insert(employees).values(SEED_NAMES.map((name, i) => ({ name, sortOrder: i + 1 }))).run();
    return SEED_NAMES.length;
  });
}
