import { describe, expect, it } from "vitest";
import * as d from "@/lib/dates";
import { attendanceRate, countMarks, daysWorked, formatRate, peoplePresent, type Mark } from "@/lib/marks";
import { parseAddress } from "@/lib/db/address";
import { rangeSchema, setMarkSchema } from "@/lib/validation";
import { START } from "./helpers";

describe("totals", () => {
  const counts = countMarks(["P", "P", "P", "HD", "A", "L", "WO", "H", null, undefined]);

  it("counts every mark and ignores blanks", () => {
    expect(counts).toEqual({ P: 3, HD: 1, A: 1, L: 1, WO: 1, H: 1 });
  });
  it("works out days worked, people present and attendance %", () => {
    expect(daysWorked(counts)).toBe(3.5);
    expect(peoplePresent(counts)).toBe(4);
    expect(attendanceRate(counts)).toBeCloseTo(3.5 / 6);
    expect(formatRate(attendanceRate(counts))).toBe("58.3%");
  });
  it("shows - when nothing counts towards the percentage", () => {
    for (const marks of [[], ["WO", "H", null]] as (Mark | null)[][]) {
      expect(attendanceRate(countMarks(marks))).toBeNull();
      expect(formatRate(attendanceRate(countMarks(marks)))).toBe("-");
    }
  });
  it("shows 0% rather than - when every counted day was missed", () => {
    expect(formatRate(attendanceRate(countMarks(["A", "L"])))).toBe("0%");
  });
});

describe("dates", () => {
  it("knows month lengths, including leap years", () => {
    const lengths = Array.from({ length: 12 }, (_, i) => d.daysInMonth(d.addMonths("2027-01", i)));
    expect(lengths).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect([d.daysInMonth("2028-02"), d.daysInMonth("2100-02"), d.daysInMonth("2000-02")]).toEqual([29, 28, 29]);
  });
  it("shows only 20 to 31 in December 2026, and whole months after that", () => {
    const december = d.visibleDates("2026-12", START);
    expect([december.length, december[0], december.at(-1)]).toEqual([12, "2026-12-20", "2026-12-31"]);
    expect(d.visibleDates("2027-02", START)).toHaveLength(28);
    expect(d.visibleDates("2026-11", START)).toEqual([]);
  });
  it("agrees with the platform calendar on weekdays and next days", () => {
    let date = "2026-12-20";
    for (let i = 0; i < 1500; i++) {
      const reference = new Date(Date.UTC(2026, 11, 20 + i));
      expect(date).toBe(reference.toISOString().slice(0, 10));
      expect(d.weekdayIndex(date)).toBe(reference.getUTCDay());
      const next = d.addDays(date, 1);
      expect(d.addDays(next, -1)).toBe(date);
      date = next;
    }
  });
  it("rejects dates that do not exist", () => {
    for (const bad of ["2027-02-29", "2027-13-01", "2027-00-10", "2027-1-1", "2027-01-32", "", "2027-01-01x"]) {
      expect(d.isValidDate(bad), bad).toBe(false);
    }
  });
  it("takes today from Asia/Kolkata", () => {
    expect(d.todayInKolkata(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12-31");
    expect(d.todayInKolkata(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
  });
  it("opens on the current month, or the start month before that", () => {
    expect(d.defaultMonth(START, "2026-10-03")).toBe("2026-12");
    expect(d.defaultMonth(START, "2026-12-05")).toBe("2026-12");
    expect(d.defaultMonth(START, "2027-03-01")).toBe("2027-03");
  });
  it("defaults the summary to 2026-12-20 to 2027-02-28", () => {
    expect(d.defaultRange(START)).toEqual({ from: "2026-12-20", to: "2027-02-28" });
  });
});

describe("validation", () => {
  it("checks summary ranges", () => {
    const ok = (from: string, to: string) => rangeSchema(START).safeParse({ from, to }).success;
    expect(ok("2026-12-20", "2027-02-28")).toBe(true);
    expect(ok("2026-12-19", "2027-02-28")).toBe(false);
    expect(ok("2027-02-01", "2027-01-01")).toBe(false);
    expect(ok("2026-12-20", "2999-12-31")).toBe(false);
    expect(ok("nonsense", "2027-01-01")).toBe(false);
  });
  it("rejects unknown marks", () => {
    expect(setMarkSchema.safeParse({ employeeId: 1, date: START, status: "X" }).success).toBe(false);
    expect(setMarkSchema.safeParse({ employeeId: 1, date: START, status: null }).success).toBe(true);
  });
});

describe("Supabase address", () => {
  const pooler = "aws-0-ap-south-1.pooler.supabase.com";
  it("fills in the password safely and uses the transaction port", () => {
    const address = parseAddress(` DATABASE_URL="postgresql://postgres.abc:[YOUR-PASSWORD]@${pooler}:5432/postgres" `);
    expect(address.password).toBeNull();
    const url = address.withPassword("p@s/s$w#d");
    expect(url).toBe(`postgresql://postgres.abc:p%40s%2Fs%24w%23d@${pooler}:6543/postgres`);
    expect(decodeURIComponent(new URL(url).password)).toBe("p@s/s$w#d");
  });
  it("finds a password that is already in the address", () => {
    expect(parseAddress(`postgresql://postgres.abc:a@b/c@${pooler}:6543/postgres`).password).toBe("a@b/c");
  });
  it("refuses other addresses", () => {
    expect(() => parseAddress("https://abc.supabase.co")).toThrow(/not a database address/);
    expect(() => parseAddress("postgresql://postgres:x@db.abc.supabase.co:5432/postgres")).toThrow(/Transaction pooler/);
  });
});
