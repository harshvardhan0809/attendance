import { and, asc, desc, eq, gt, lt, max } from "drizzle-orm";
import type { Db } from "./db/open";
import { employees } from "./db/schema";
import { UserError } from "./user-error";

type Details = { name: string; employeeCode: string | null; department: string | null };

export function listEmployees(db: Db) {
  return db.select().from(employees).orderBy(asc(employees.sortOrder), asc(employees.id)).all();
}

function nextSortOrder(db: Pick<Db, "select">) {
  return (db.select({ value: max(employees.sortOrder) }).from(employees).get()?.value ?? 0) + 1;
}

function rethrowDuplicateCode(error: unknown, code: string | null): never {
  for (let e = error; e instanceof Error; e = e.cause) {
    if ((e as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE") {
      throw new UserError(`Employee code "${code}" is already in use.`);
    }
  }
  throw error;
}

export function addEmployee(db: Db, details: Details) {
  try {
    db.insert(employees).values({ ...details, sortOrder: nextSortOrder(db) }).run();
  } catch (error) {
    rethrowDuplicateCode(error, details.employeeCode);
  }
}

export function updateEmployee(db: Db, { id, ...details }: Details & { id: number }) {
  try {
    const { changes } = db.update(employees).set(details).where(eq(employees.id, id)).run();
    if (changes === 0) throw new UserError("That employee no longer exists. Reload the page.");
  } catch (error) {
    rethrowDuplicateCode(error, details.employeeCode);
  }
}

/** Adds names in order, skipping any already on the list (ignoring case). */
export function addEmployees(db: Db, names: string[]) {
  return db.transaction((tx) => {
    const seen = new Set(tx.select({ name: employees.name }).from(employees).all().map((e) => e.name.toLowerCase()));
    const skipped: string[] = [];
    const added: string[] = [];
    let sortOrder = nextSortOrder(tx);
    for (const name of names) {
      if (seen.has(name.toLowerCase())) {
        skipped.push(name);
        continue;
      }
      seen.add(name.toLowerCase());
      tx.insert(employees).values({ name, sortOrder: sortOrder++ }).run();
      added.push(name);
    }
    return { added, skipped };
  });
}

/** Swaps an active employee with the nearest active one above or below. */
export function moveEmployee(db: Db, id: number, direction: "up" | "down") {
  db.transaction((tx) => {
    const current = tx.select().from(employees).where(eq(employees.id, id)).get();
    if (!current) throw new UserError("That employee no longer exists. Reload the page.");
    const up = direction === "up";
    const neighbour = tx
      .select()
      .from(employees)
      .where(
        and(
          eq(employees.active, true),
          up ? lt(employees.sortOrder, current.sortOrder) : gt(employees.sortOrder, current.sortOrder),
        ),
      )
      .orderBy(up ? desc(employees.sortOrder) : asc(employees.sortOrder))
      .limit(1)
      .get();
    if (!neighbour) return;
    tx.update(employees).set({ sortOrder: neighbour.sortOrder }).where(eq(employees.id, current.id)).run();
    tx.update(employees).set({ sortOrder: current.sortOrder }).where(eq(employees.id, neighbour.id)).run();
  });
}

/** Deactivating keeps every attendance mark. */
export function setEmployeeActive(db: Db, id: number, active: boolean) {
  const { changes } = db.update(employees).set({ active }).where(eq(employees.id, id)).run();
  if (changes === 0) throw new UserError("That employee no longer exists. Reload the page.");
}
