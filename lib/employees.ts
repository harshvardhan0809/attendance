import { and, asc, desc, eq, gt, lt, max } from "drizzle-orm";
import type { Db } from "./db/open";
import { employees } from "./db/schema";
import { UserError } from "./user-error";

type Details = { name: string; employeeCode: string | null; department: string | null };

export async function listEmployees(db: Db) {
  return db.select().from(employees).orderBy(asc(employees.sortOrder), asc(employees.id));
}

async function nextSortOrder(db: Db) {
  const [row] = await db.select({ value: max(employees.sortOrder) }).from(employees);
  return (row?.value ?? 0) + 1;
}

function rethrowDuplicateCode(error: unknown, code: string | null): never {
  for (let e = error; e instanceof Error; e = e.cause) {
    if ((e as { code?: string }).code === "23505") {
      throw new UserError(`Employee code "${code}" is already in use.`);
    }
  }
  throw error;
}

export async function addEmployee(db: Db, details: Details) {
  try {
    await db.insert(employees).values({ ...details, sortOrder: await nextSortOrder(db) });
  } catch (error) {
    rethrowDuplicateCode(error, details.employeeCode);
  }
}

export async function updateEmployee(db: Db, { id, ...details }: Details & { id: number }) {
  try {
    const changed = await db.update(employees).set(details).where(eq(employees.id, id)).returning({ id: employees.id });
    if (changed.length === 0) throw new UserError("That employee no longer exists. Reload the page.");
  } catch (error) {
    rethrowDuplicateCode(error, details.employeeCode);
  }
}

/** Adds names in order, skipping any already on the list (ignoring case). */
export async function addEmployees(db: Db, names: string[]) {
  const existing = await db.select({ name: employees.name }).from(employees);
  const seen = new Set(existing.map((e) => e.name.toLowerCase()));
  const skipped: string[] = [];
  const added: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    (seen.has(key) ? skipped : added).push(name);
    seen.add(key);
  }
  if (added.length > 0) {
    const first = await nextSortOrder(db);
    await db.insert(employees).values(added.map((name, i) => ({ name, sortOrder: first + i })));
  }
  return { added, skipped };
}

/** Swaps an active employee with the nearest active one above or below. */
export async function moveEmployee(db: Db, id: number, direction: "up" | "down") {
  const [current] = await db.select().from(employees).where(eq(employees.id, id));
  if (!current) throw new UserError("That employee no longer exists. Reload the page.");
  const up = direction === "up";
  const [neighbour] = await db
    .select()
    .from(employees)
    .where(
      and(
        eq(employees.active, true),
        up ? lt(employees.sortOrder, current.sortOrder) : gt(employees.sortOrder, current.sortOrder),
      ),
    )
    .orderBy(up ? desc(employees.sortOrder) : asc(employees.sortOrder))
    .limit(1);
  if (!neighbour) return;
  await db.transaction(async (tx) => {
    await tx.update(employees).set({ sortOrder: neighbour.sortOrder }).where(eq(employees.id, current.id));
    await tx.update(employees).set({ sortOrder: current.sortOrder }).where(eq(employees.id, neighbour.id));
  });
}

/** Deactivating keeps every attendance mark. */
export async function setEmployeeActive(db: Db, id: number, active: boolean) {
  const changed = await db.update(employees).set({ active }).where(eq(employees.id, id)).returning({ id: employees.id });
  if (changed.length === 0) throw new UserError("That employee no longer exists. Reload the page.");
}
