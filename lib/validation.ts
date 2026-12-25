import { z } from "zod";
import { isValidDate, isValidMonth, monthsBetween } from "./dates";
import { MARKS } from "./marks";

export const MAX_RANGE_MONTHS = 60;

const id = z.number().int().positive();
export const dateSchema = z.string().refine(isValidDate, "Enter a real date.");
export const monthSchema = z.string().refine(isValidMonth, "Enter a month as YYYY-MM.");

const collapse = (value: string) => value.replace(/\s+/g, " ").trim();
const nameSchema = z
  .string()
  .transform(collapse)
  .pipe(z.string().min(1, "Enter a name.").max(80, "Names can have at most 80 characters."));
const optionalText = (label: string) =>
  z
    .string()
    .transform(collapse)
    .pipe(z.string().max(40, `${label} can have at most 40 characters.`))
    .transform((value) => value || null);

export const setMarkSchema = z.object({ employeeId: id, date: dateSchema, status: z.enum(MARKS).nullable() });
export const markAllSchema = z.object({ date: dateSchema });
export const undoMarkAllSchema = z.object({ date: dateSchema, employeeIds: z.array(id).max(5000) });

export const employeeSchema = z.object({
  name: nameSchema,
  employeeCode: optionalText("Employee code"),
  department: optionalText("Department"),
});
export const updateEmployeeSchema = employeeSchema.extend({ id });
export const moveEmployeeSchema = z.object({ id, direction: z.enum(["up", "down"]) });
export const setActiveSchema = z.object({ id, active: z.boolean() });
export const bulkAddSchema = z.object({
  names: z
    .string()
    .max(50_000, "That is too much text to add at once.")
    .transform((text) => text.split(/\r?\n/).map(collapse).filter(Boolean))
    .pipe(z.array(nameSchema).min(1, "Paste at least one name.").max(500, "Add at most 500 names at once.")),
});

/** A summary range: real dates, in order, not before the attendance start date. */
export const rangeSchema = (startDate: string) =>
  z
    .object({ from: dateSchema, to: dateSchema })
    .refine((r) => r.from >= startDate, `Attendance starts on ${startDate}. Choose a later "From" date.`)
    .refine((r) => r.from <= r.to, `The "From" date must not be after the "To" date.`)
    // String comparison first, so a huge range is never expanded into months.
    .refine(
      (r) => r.from > r.to || monthsBetween(r.from, r.to).length <= MAX_RANGE_MONTHS,
      `Choose a range of at most ${MAX_RANGE_MONTHS} months.`,
    );
