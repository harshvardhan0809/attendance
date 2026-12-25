import { sql } from "drizzle-orm";
import { z } from "zod";
import { isValidDate } from "../dates";
import { MARKS } from "../marks";
import type { Db } from "./open";
import { attendance, employees } from "./schema";

const id = z.number().int().positive();
const backupSchema = z.object({
  employees: z.array(
    z.object({
      id,
      name: z.string(),
      employeeCode: z.string().nullable(),
      department: z.string().nullable(),
      sortOrder: z.number().int(),
      active: z.boolean(),
      createdAt: z.coerce.date(),
    }),
  ),
  attendance: z.array(
    z.object({
      id,
      employeeId: id,
      date: z.string().refine(isValidDate),
      status: z.enum(MARKS),
      updatedAt: z.coerce.date(),
    }),
  ),
});
export type Backup = z.output<typeof backupSchema>;

export function readBackup(json: string): Backup {
  try {
    return backupSchema.parse(JSON.parse(json));
  } catch {
    throw new Error("That file is not a valid attendance backup.");
  }
}

/** Reads both tables from one snapshot, so the copy is consistent while the app is in use. */
export function exportData(db: Db): Promise<Backup> {
  return db.transaction(
    async (tx) => ({
      employees: await tx.select().from(employees).orderBy(employees.id),
      attendance: await tx.select().from(attendance).orderBy(attendance.id),
    }),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

/** Replaces all data in one transaction: if any part fails, the old data stays. */
export async function importData(db: Db, backup: Backup) {
  await db.transaction(async (tx) => {
    await tx.delete(attendance);
    await tx.delete(employees);
    for (let i = 0; i < backup.employees.length; i += 1000) {
      await tx.insert(employees).values(backup.employees.slice(i, i + 1000));
    }
    for (let i = 0; i < backup.attendance.length; i += 1000) {
      await tx.insert(attendance).values(backup.attendance.slice(i, i + 1000));
    }
    // Restored rows keep their ids, so move the id counters past them.
    for (const [name, table] of [["employees", employees], ["attendance", attendance]] as const) {
      await tx.execute(
        sql`select setval(pg_get_serial_sequence(${name}, 'id'), (select coalesce(max(id), 0) + 1 from ${table}), false)`,
      );
    }
  });
}
