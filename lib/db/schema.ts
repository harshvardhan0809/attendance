import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { MARKS } from "../marks";

// Row level security is on with no policies, so Supabase's public Data API can
// read or change nothing. The app connects as the table owner, which bypasses it.

const id = () => integer("id").primaryKey().generatedByDefaultAsIdentity();

export const employees = pgTable("employees", {
  id: id(),
  name: text("name").notNull(),
  employeeCode: text("employee_code").unique("employees_employee_code_unique"),
  department: text("department"),
  sortOrder: integer("sort_order").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const attendance = pgTable(
  "attendance",
  {
    id: id(),
    employeeId: integer("employee_id").notNull().references(() => employees.id),
    date: text("date").notNull(),
    status: text("status", { enum: MARKS }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("attendance_employee_date").on(t.employeeId, t.date),
    index("attendance_date").on(t.date),
    check("attendance_status", sql`${t.status} in ('P', 'A', 'HD', 'L', 'WO', 'H')`),
  ],
).enableRLS();

/** Failed (or in-progress) logins, kept in the database so a restart does not reset the limit. */
export const loginAttempts = pgTable("login_attempts", {
  id: id(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull(),
}).enableRLS();

export type Employee = typeof employees.$inferSelect;
