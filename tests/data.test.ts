import readXlsxFile from "read-excel-file/node";
import { beforeEach, describe, expect, it } from "vitest";
import { getMonthRows, getSummary, markAllPresent, setMark, undoMarkAllPresent } from "@/lib/attendance";
import { visibleDates } from "@/lib/dates";
import { exportData, importData, readBackup } from "@/lib/db/copy";
import type { Db } from "@/lib/db/open";
import { attendance } from "@/lib/db/schema";
import { SEED_NAMES, seedEmployees } from "@/lib/db/seed";
import * as people from "@/lib/employees";
import { monthWorkbook, summaryWorkbook } from "@/lib/xlsx";
import { seededDb, START } from "./helpers";

let db: Db;
beforeEach(async () => {
  db = await seededDb();
});
const names = async () => (await people.listEmployees(db)).filter((e) => e.active).map((e) => e.name);
const mark = (employeeId: number, date: string, status: "P" | "A" | "HD" | "L" | "WO" | "H" | null) =>
  setMark(db, START, { employeeId, date, status });

describe("seed", () => {
  it("adds the five employees in order, once, with no marks", async () => {
    expect(await names()).toEqual(["Sandeep", "Sushil", "Atul", "Satender", "Sonu"]);
    expect(await seedEmployees(db)).toBe(0);
    expect(await names()).toEqual(SEED_NAMES);
    expect(await db.select().from(attendance)).toEqual([]);
  });
  it("does not bring back a name that was changed", async () => {
    await people.updateEmployee(db, { id: 5, name: "Sonu Kumar", employeeCode: null, department: null });
    await seedEmployees(db);
    expect(await names()).toHaveLength(5);
  });
});

describe("marks", () => {
  it("rejects 2026-12-19 and accepts 2026-12-20", async () => {
    await expect(mark(1, "2026-12-19", "P")).rejects.toThrow(/starts on 2026-12-20/);
    await expect(markAllPresent(db, START, "2026-12-19")).rejects.toThrow(/starts on 2026-12-20/);
    await mark(1, "2026-12-20", "P");
    expect(await db.select().from(attendance)).toMatchObject([{ employeeId: 1, date: "2026-12-20", status: "P" }]);
  });
  it("replaces and clears a mark without duplicates", async () => {
    await mark(1, "2026-12-21", "P");
    await mark(1, "2026-12-21", "A");
    expect(await db.select().from(attendance)).toMatchObject([{ status: "A" }]);
    await mark(1, "2026-12-21", null);
    expect(await db.select().from(attendance)).toEqual([]);
  });
  it("rejects an unknown employee", async () => {
    await expect(mark(99, "2026-12-21", "P")).rejects.toThrow(/no longer exists/);
  });
  it("marks everyone present in blank cells only, and undoes just those", async () => {
    await mark(2, "2026-12-21", "L");
    await mark(3, "2026-12-21", "P");
    await people.setEmployeeActive(db, 5, false);
    const filled = await markAllPresent(db, START, "2026-12-21");
    expect(filled.sort()).toEqual([1, 4]);
    await mark(4, "2026-12-21", "A"); // changed after the bulk mark, so undo leaves it
    expect(await undoMarkAllPresent(db, "2026-12-21", filled)).toEqual([1]);
    const rows = await getMonthRows(db, "2026-12", START);
    expect(rows.map((r) => r.marks["2026-12-21"])).toEqual([undefined, "L", "P", "A"]);
  });
});

describe("employees", () => {
  it("keeps history when deactivated, and shows it only where there are marks", async () => {
    await mark(1, "2026-12-22", "P");
    await people.setEmployeeActive(db, 1, false);
    const shown = async (month: string) => (await getMonthRows(db, month, START)).map((r) => r.name);
    expect(await shown("2026-12")).toContain("Sandeep");
    expect(await shown("2027-01")).not.toContain("Sandeep");
    expect((await getSummary(db, START, "2027-02-28")).rows.map((r) => r.name)).toContain("Sandeep");
    expect((await getSummary(db, "2027-01-01", "2027-02-28")).rows.map((r) => r.name)).not.toContain("Sandeep");
    await people.setEmployeeActive(db, 1, true);
    expect((await shown("2027-01"))[0]).toBe("Sandeep");
  });
  it("reorders past inactive people", async () => {
    await people.setEmployeeActive(db, 2, false);
    await people.moveEmployee(db, 3, "up");
    expect(await names()).toEqual(["Atul", "Sandeep", "Satender", "Sonu"]);
    await people.moveEmployee(db, 3, "up");
    expect((await names())[0]).toBe("Atul");
  });
  it("rejects a duplicate code but allows many blank ones", async () => {
    const details = { name: "Asha", employeeCode: "E1", department: null };
    await people.addEmployee(db, details);
    await expect(people.addEmployee(db, details)).rejects.toThrow('Employee code "E1" is already in use.');
    await expect(people.updateEmployee(db, { id: 1, ...details })).rejects.toThrow(/already in use/);
  });
  it("adds many names and skips repeats", async () => {
    expect(await people.addEmployees(db, ["Asha", "sonu", "Ravi", "asha"])).toEqual({
      added: ["Asha", "Ravi"],
      skipped: ["sonu", "asha"],
    });
    expect((await names()).slice(-2)).toEqual(["Asha", "Ravi"]);
  });
});

describe("backup", () => {
  it("restores everything, and new employees still get a fresh id", async () => {
    await mark(1, "2026-12-20", "HD");
    await people.setEmployeeActive(db, 5, false);
    const saved = await exportData(db);
    await people.addEmployee(db, { name: "Temporary", employeeCode: null, department: null });
    await mark(1, "2026-12-20", "A");
    await importData(db, readBackup(JSON.stringify(saved)));
    expect(await exportData(db)).toEqual(saved);
    await people.addEmployee(db, { name: "Asha", employeeCode: null, department: null });
    expect((await people.listEmployees(db)).at(-1)).toMatchObject({ id: 6, name: "Asha" });
    expect(() => readBackup("{}")).toThrow(/not a valid/);
  });
});

describe("summary and export", () => {
  beforeEach(async () => {
    await mark(1, "2026-12-20", "P");
    await mark(1, "2026-12-31", "HD");
    await mark(1, "2027-01-01", "H");
    await mark(1, "2027-01-02", "A");
    await mark(1, "2027-02-28", "P");
    await mark(1, "2027-03-01", "P"); // outside the range
  });

  it("adds up days worked per month and in total", async () => {
    const { months, rows } = await getSummary(db, START, "2027-02-28");
    expect(months).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(rows[0]).toMatchObject({
      byMonth: { "2026-12": 1.5, "2027-01": 0, "2027-02": 1 },
      worked: 2.5,
      counts: { P: 2, HD: 1, A: 1, L: 0, H: 1, WO: 0 },
    });
  });
  it("writes the same numbers to the summary workbook", async () => {
    const { months, rows } = await getSummary(db, START, "2027-02-28");
    const [{ data: sheet }] = await readXlsxFile(await summaryWorkbook(START, "2027-02-28", months, rows));
    expect(sheet[2]).toEqual(["Sandeep", null, null, 1.5, 0, 1, 2.5, 1, 0, 1, 0.625]);
    expect(sheet[3].at(-1)).toBe("-");
  });
  it("writes the month grid to a workbook", async () => {
    const dates = visibleDates("2026-12", START);
    const [{ data: sheet }] = await readXlsxFile(await monthWorkbook("2026-12", dates, await getMonthRows(db, "2026-12", START)));
    expect(sheet[1].slice(3, 5)).toEqual(["Sun", "Mon"]);
    expect(sheet[2].slice(3, 15)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]);
    expect([sheet[3][3], sheet[3][14], sheet[3].at(-1)]).toEqual(["P", "HD", 1.5]);
    expect([sheet[8][3], sheet[8][4], sheet[8][14]]).toEqual([1, 0, 1]);
  });
});
