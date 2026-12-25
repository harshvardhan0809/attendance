import readXlsxFile from "read-excel-file/node";
import { beforeEach, describe, expect, it } from "vitest";
import { getMonthRows, getSummary, markAllPresent, setMark, undoMarkAllPresent } from "@/lib/attendance";
import { visibleDates } from "@/lib/dates";
import type { Db } from "@/lib/db/open";
import { attendance } from "@/lib/db/schema";
import { SEED_NAMES, seedEmployees } from "@/lib/db/seed";
import * as people from "@/lib/employees";
import { monthWorkbook, summaryWorkbook } from "@/lib/xlsx";
import { seededDb, START } from "./helpers";

let db: Db;
beforeEach(() => {
  db = seededDb();
});
const names = () => people.listEmployees(db).filter((e) => e.active).map((e) => e.name);
const mark = (employeeId: number, date: string, status: "P" | "A" | "HD" | "L" | "WO" | "H" | null) =>
  setMark(db, START, { employeeId, date, status });

describe("seed", () => {
  it("adds the five employees in order, once, with no marks", () => {
    expect(names()).toEqual(["Sandeep", "Sushil", "Atul", "Satender", "Sonu"]);
    expect(seedEmployees(db)).toBe(0);
    expect(names()).toEqual(SEED_NAMES);
    expect(db.select().from(attendance).all()).toEqual([]);
  });
  it("does not bring back a name that was changed", () => {
    people.updateEmployee(db, { id: 5, name: "Sonu Kumar", employeeCode: null, department: null });
    seedEmployees(db);
    expect(names()).toHaveLength(5);
  });
});

describe("marks", () => {
  it("rejects 2026-12-19 and accepts 2026-12-20", () => {
    expect(() => mark(1, "2026-12-19", "P")).toThrow(/starts on 2026-12-20/);
    expect(() => markAllPresent(db, START, "2026-12-19")).toThrow(/starts on 2026-12-20/);
    mark(1, "2026-12-20", "P");
    expect(db.select().from(attendance).all()).toMatchObject([{ employeeId: 1, date: "2026-12-20", status: "P" }]);
  });
  it("replaces and clears a mark without duplicates", () => {
    mark(1, "2026-12-21", "P");
    mark(1, "2026-12-21", "A");
    expect(db.select().from(attendance).all()).toMatchObject([{ status: "A" }]);
    mark(1, "2026-12-21", null);
    expect(db.select().from(attendance).all()).toEqual([]);
  });
  it("rejects an unknown employee", () => {
    expect(() => mark(99, "2026-12-21", "P")).toThrow(/no longer exists/);
  });
  it("marks everyone present in blank cells only, and undoes just those", () => {
    mark(2, "2026-12-21", "L");
    mark(3, "2026-12-21", "P");
    people.setEmployeeActive(db, 5, false);
    const filled = markAllPresent(db, START, "2026-12-21");
    expect(filled.sort()).toEqual([1, 4]);
    mark(4, "2026-12-21", "A"); // changed after the bulk mark, so undo leaves it
    expect(undoMarkAllPresent(db, "2026-12-21", filled)).toEqual([1]);
    const rows = getMonthRows(db, "2026-12", START);
    expect(rows.map((r) => r.marks["2026-12-21"])).toEqual([undefined, "L", "P", "A"]);
  });
});

describe("employees", () => {
  it("keeps history when deactivated, and shows it only where there are marks", () => {
    mark(1, "2026-12-22", "P");
    people.setEmployeeActive(db, 1, false);
    const shown = (month: string) => getMonthRows(db, month, START).map((r) => r.name);
    expect(shown("2026-12")).toContain("Sandeep");
    expect(shown("2027-01")).not.toContain("Sandeep");
    expect(getSummary(db, START, "2027-02-28").rows.map((r) => r.name)).toContain("Sandeep");
    expect(getSummary(db, "2027-01-01", "2027-02-28").rows.map((r) => r.name)).not.toContain("Sandeep");
    people.setEmployeeActive(db, 1, true);
    expect(shown("2027-01")[0]).toBe("Sandeep");
  });
  it("reorders past inactive people", () => {
    people.setEmployeeActive(db, 2, false);
    people.moveEmployee(db, 3, "up");
    expect(names()).toEqual(["Atul", "Sandeep", "Satender", "Sonu"]);
    people.moveEmployee(db, 3, "up");
    expect(names()[0]).toBe("Atul");
  });
  it("rejects a duplicate code but allows many blank ones", () => {
    const details = { name: "Asha", employeeCode: "E1", department: null };
    people.addEmployee(db, details);
    expect(() => people.addEmployee(db, details)).toThrow('Employee code "E1" is already in use.');
    expect(() => people.updateEmployee(db, { id: 1, ...details })).toThrow(/already in use/);
  });
  it("adds many names and skips repeats", () => {
    expect(people.addEmployees(db, ["Asha", "sonu", "Ravi", "asha"])).toEqual({
      added: ["Asha", "Ravi"],
      skipped: ["sonu", "asha"],
    });
    expect(names().slice(-2)).toEqual(["Asha", "Ravi"]);
  });
});

describe("summary and export", () => {
  beforeEach(() => {
    mark(1, "2026-12-20", "P");
    mark(1, "2026-12-31", "HD");
    mark(1, "2027-01-01", "H");
    mark(1, "2027-01-02", "A");
    mark(1, "2027-02-28", "P");
    mark(1, "2027-03-01", "P"); // outside the range
  });

  it("adds up days worked per month and in total", () => {
    const { months, rows } = getSummary(db, START, "2027-02-28");
    expect(months).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(rows[0]).toMatchObject({
      byMonth: { "2026-12": 1.5, "2027-01": 0, "2027-02": 1 },
      worked: 2.5,
      counts: { P: 2, HD: 1, A: 1, L: 0, H: 1, WO: 0 },
    });
  });
  it("writes the same numbers to the summary workbook", async () => {
    const { months, rows } = getSummary(db, START, "2027-02-28");
    const [{ data: sheet }] = await readXlsxFile(await summaryWorkbook(START, "2027-02-28", months, rows));
    expect(sheet[2]).toEqual(["Sandeep", null, null, 1.5, 0, 1, 2.5, 1, 0, 1, 0.625]);
    expect(sheet[3].at(-1)).toBe("-");
  });
  it("writes the month grid to a workbook", async () => {
    const dates = visibleDates("2026-12", START);
    const [{ data: sheet }] = await readXlsxFile(await monthWorkbook("2026-12", dates, getMonthRows(db, "2026-12", START)));
    expect(sheet[1].slice(3, 5)).toEqual(["Sun", "Mon"]);
    expect(sheet[2].slice(3, 15)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]);
    expect([sheet[3][3], sheet[3][14], sheet[3].at(-1)]).toEqual(["P", "HD", 1.5]);
    expect([sheet[8][3], sheet[8][4], sheet[8][14]]).toEqual([1, 0, 1]);
  });
});
