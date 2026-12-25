import { and, asc, between, eq, inArray, or } from "drizzle-orm";
import { firstDate, lastDate, monthOf, monthsBetween, type DateKey, type MonthKey } from "./dates";
import type { Db } from "./db/open";
import { attendance, employees } from "./db/schema";
import { countMarks, daysWorked, type Counts, type Mark } from "./marks";
import { UserError } from "./user-error";

export type Row = {
  id: number;
  name: string;
  employeeCode: string | null;
  department: string | null;
  active: boolean;
  marks: Record<DateKey, Mark>;
};

function assertOpenDate(date: DateKey, startDate: DateKey) {
  if (date < startDate) throw new UserError(`Attendance starts on ${startDate}. Earlier dates cannot be marked.`);
}

/** Active employees, plus inactive ones that have a mark inside the range. */
export function getRows(db: Db, from: DateKey, to: DateKey): Row[] {
  const inRange = between(attendance.date, from, to);
  const marked = db.select({ id: attendance.employeeId }).from(attendance).where(inRange);
  const people = db
    .select()
    .from(employees)
    .where(or(eq(employees.active, true), inArray(employees.id, marked)))
    .orderBy(asc(employees.sortOrder), asc(employees.id))
    .all();
  const rows = new Map<number, Row>(
    people.map((e) => [
      e.id,
      { id: e.id, name: e.name, employeeCode: e.employeeCode, department: e.department, active: e.active, marks: {} },
    ]),
  );
  for (const m of db.select().from(attendance).where(inRange).all()) {
    const row = rows.get(m.employeeId);
    if (row) row.marks[m.date] = m.status;
  }
  return [...rows.values()];
}

export function getMonthRows(db: Db, month: MonthKey, startDate: DateKey) {
  const first = firstDate(month);
  return getRows(db, first < startDate ? startDate : first, lastDate(month));
}

/** Sets one mark, or clears it when status is null. */
export function setMark(
  db: Db,
  startDate: DateKey,
  input: { employeeId: number; date: DateKey; status: Mark | null },
) {
  const { employeeId, date, status } = input;
  assertOpenDate(date, startDate);
  if (!db.select({ id: employees.id }).from(employees).where(eq(employees.id, employeeId)).get()) {
    throw new UserError("That employee no longer exists. Reload the page.");
  }
  if (status === null) {
    db.delete(attendance).where(and(eq(attendance.employeeId, employeeId), eq(attendance.date, date))).run();
    return;
  }
  const updatedAt = new Date();
  db.insert(attendance)
    .values({ employeeId, date, status, updatedAt })
    .onConflictDoUpdate({ target: [attendance.employeeId, attendance.date], set: { status, updatedAt } })
    .run();
}

/** Marks active employees present where the day is blank. Returns the ids it filled. */
export function markAllPresent(db: Db, startDate: DateKey, date: DateKey): number[] {
  assertOpenDate(date, startDate);
  return db.transaction((tx) => {
    const people = tx.select({ id: employees.id }).from(employees).where(eq(employees.active, true)).all();
    if (people.length === 0) return [];
    return tx
      .insert(attendance)
      .values(people.map((e) => ({ employeeId: e.id, date, status: "P" as const, updatedAt: new Date() })))
      .onConflictDoNothing()
      .returning({ id: attendance.employeeId })
      .all()
      .map((r) => r.id);
  });
}

/** Clears the given marks if they are still Present. Returns the ids it cleared. */
export function undoMarkAllPresent(db: Db, date: DateKey, employeeIds: number[]): number[] {
  return db
    .delete(attendance)
    .where(and(eq(attendance.date, date), eq(attendance.status, "P"), inArray(attendance.employeeId, employeeIds)))
    .returning({ id: attendance.employeeId })
    .all()
    .map((r) => r.id);
}

export type SummaryRow = Omit<Row, "marks"> & { byMonth: Record<MonthKey, number>; counts: Counts; worked: number };

export function getSummary(db: Db, from: DateKey, to: DateKey): { months: MonthKey[]; rows: SummaryRow[] } {
  const months = monthsBetween(from, to);
  const rows = getRows(db, from, to).map(({ marks, ...person }) => {
    const entries = Object.entries(marks);
    const counts = countMarks(entries.map(([, mark]) => mark));
    const byMonth = Object.fromEntries(
      months.map((month) => [
        month,
        daysWorked(countMarks(entries.filter(([date]) => monthOf(date) === month).map(([, mark]) => mark))),
      ]),
    );
    return { ...person, byMonth, counts, worked: daysWorked(counts) };
  });
  return { months, rows };
}
