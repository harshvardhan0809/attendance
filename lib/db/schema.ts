import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { MARKS } from "../marks";

export const employees = sqliteTable("employees", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  employeeCode: text("employee_code").unique(),
  department: text("department"),
  sortOrder: integer("sort_order").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
});

export const attendance = sqliteTable(
  "attendance",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    employeeId: integer("employee_id").notNull().references(() => employees.id),
    date: text("date").notNull(),
    status: text("status", { enum: MARKS }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    unique("attendance_employee_date").on(t.employeeId, t.date),
    index("attendance_date").on(t.date),
    check("attendance_status", sql`${t.status} in ('P', 'A', 'HD', 'L', 'WO', 'H')`),
  ],
);

/** Failed (or in-progress) logins, kept in the database so a restart does not reset the limit. */
export const loginAttempts = sqliteTable("login_attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  attemptedAt: integer("attempted_at", { mode: "timestamp_ms" }).notNull(),
});

export type Employee = typeof employees.$inferSelect;
