import writeExcelFile, { type SheetData } from "write-excel-file/node";
import { countMarks, daysWorked, attendanceRate, MARK_FILLS, MARK_LABELS, MARKS, peoplePresent } from "./marks";
import { dayOf, formatDate, formatMonth, formatShortMonth, weekday, type DateKey, type MonthKey } from "./dates";
import type { Row, SummaryRow } from "./attendance";

const HEADER = { fontWeight: "bold", backgroundColor: "#F3F4F6" } as const;
const header = (value: string | number, align: "left" | "center" = "center") => ({ value, align, ...HEADER });
const number = (value: number) => ({ value, align: "center" as const });
const displayName = (p: { name: string; active: boolean }) => (p.active ? p.name : `${p.name} (inactive)`);

export async function monthWorkbook(month: MonthKey, dates: DateKey[], rows: Row[]): Promise<Buffer> {
  const countColumns = [...MARKS, "Days worked"];
  const data: SheetData = [
    [{ value: `Attendance: ${formatMonth(month)}`, fontWeight: "bold", fontSize: 14 }],
    [
      header("Employee", "left"),
      header("Code", "left"),
      header("Department", "left"),
      ...dates.map((d) => header(weekday(d))),
      ...countColumns.map(() => header("")),
    ],
    [header(""), header(""), header(""), ...dates.map((d) => header(dayOf(d))), ...countColumns.map((c) => header(c))],
    ...rows.map((row) => {
      const counts = countMarks(dates.map((d) => row.marks[d]));
      return [
        { value: displayName(row) },
        { value: row.employeeCode ?? "" },
        { value: row.department ?? "" },
        ...dates.map((d) => {
          const mark = row.marks[d];
          return mark ? { value: mark, align: "center" as const, backgroundColor: MARK_FILLS[mark] } : null;
        }),
        ...MARKS.map((m) => number(counts[m])),
        number(daysWorked(counts)),
      ];
    }),
    [
      header("Present (P + HD)", "left"),
      header(""),
      header(""),
      ...dates.map((d) => header(peoplePresent(countMarks(rows.map((r) => r.marks[d]))))),
      ...countColumns.map(() => header("")),
    ],
    [],
    [{ value: MARKS.map((m) => `${m} = ${MARK_LABELS[m]}`).join(", ") }],
  ];
  return writeExcelFile(data, {
    sheet: formatMonth(month),
    columns: [
      { width: 24 },
      { width: 12 },
      { width: 16 },
      ...dates.map(() => ({ width: 5 })),
      ...MARKS.map(() => ({ width: 6 })),
      { width: 13 },
    ],
    stickyRowsCount: 3,
    stickyColumnsCount: 1,
  }).toBuffer();
}

export async function summaryWorkbook(
  from: DateKey,
  to: DateKey,
  months: MonthKey[],
  rows: SummaryRow[],
): Promise<Buffer> {
  const data: SheetData = [
    [{ value: `Attendance summary: ${formatDate(from)} to ${formatDate(to)}`, fontWeight: "bold", fontSize: 14 }],
    [
      header("Employee", "left"),
      header("Code", "left"),
      header("Department", "left"),
      ...months.map((m) => header(formatShortMonth(m))),
      ...["Total worked", "A", "L", "HD", "Attendance %"].map((h) => header(h)),
    ],
    ...rows.map((row) => {
      const rate = attendanceRate(row.counts);
      return [
        { value: displayName(row) },
        { value: row.employeeCode ?? "" },
        { value: row.department ?? "" },
        ...months.map((m) => number(row.byMonth[m])),
        number(row.worked),
        number(row.counts.A),
        number(row.counts.L),
        number(row.counts.HD),
        rate === null
          ? { value: "-", align: "center" as const }
          : { value: rate, format: "0.0%", align: "center" as const },
      ];
    }),
    [],
    [{ value: "Month columns show days worked (P + half of HD). Attendance % = days worked / (P + HD + A + L)." }],
  ];
  return writeExcelFile(data, {
    sheet: "Summary",
    columns: [
      { width: 24 },
      { width: 12 },
      { width: 16 },
      ...months.map(() => ({ width: 11 })),
      { width: 13 },
      { width: 6 },
      { width: 6 },
      { width: 6 },
      { width: 14 },
    ],
    stickyRowsCount: 2,
    stickyColumnsCount: 1,
  }).toBuffer();
}

export function xlsxResponse(buffer: Buffer, filename: string) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
