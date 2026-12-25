"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import type { Row } from "@/lib/attendance";
import { addMonths, formatDate, formatMonth, isValidMonth, monthOf, type DateKey, type MonthKey } from "@/lib/dates";
import { MARK_CLASSES, MARK_LABELS, MARKS, type Mark } from "@/lib/marks";
import { AttendanceGrid } from "./attendance-grid";
import { DayView } from "./day-view";
import { Notice, type NoticeData } from "./notice";
import { useMarks } from "./use-marks";

type Props = {
  month: MonthKey;
  dates: DateKey[];
  startDate: DateKey;
  today: DateKey;
  initialDay: DateKey;
  rows: Row[];
};

export function AttendanceBoard({ month, dates, startDate, today, initialDay, rows: initialRows }: Props) {
  // The list is fixed while the month is open, so clearing an inactive
  // employee's last mark does not make their row vanish mid-edit.
  const [rows] = useState(initialRows);
  const { marks, busy, save, markAll, undoMarkAll } = useMarks(rows);
  const [day, setDay] = useState(initialDay);
  const [notice, setNotice] = useState<NoticeData | null>(null);

  const setMark = useCallback(
    async (row: Row, date: DateKey, mark: Mark | null) => {
      const error = await save(row.id, date, mark);
      if (error) setNotice({ kind: "error", text: `${row.name}, ${formatDate(date)} was not saved. ${error}` });
    },
    [save],
  );

  async function undo(date: DateKey, ids: number[]) {
    setNotice(null);
    const result = await undoMarkAll(date, ids);
    setNotice(
      result.ok
        ? { kind: "info", text: `Undone for ${formatDate(date)}.` }
        : { kind: "error", text: `Could not undo. ${result.error}` },
    );
  }

  async function markEveryone() {
    const date = day;
    setNotice(null);
    const result = await markAll(date);
    if (!result.ok) return setNotice({ kind: "error", text: `Could not mark everyone. ${result.error}` });
    const ids = result.data;
    if (ids.length === 0) return setNotice({ kind: "info", text: `No blank cells on ${formatDate(date)}.` });
    setNotice({
      kind: "info",
      text: `Marked ${ids.length} present on ${formatDate(date)}.`,
      undo: () => undo(date, ids),
    });
  }

  const previous = addMonths(month, -1);
  const next = addMonths(month, 1);
  const hasPrevious = previous >= monthOf(startDate);
  const currentMonth = today >= startDate ? monthOf(today) : null;

  return (
    <>
      <div className="mb-4 hidden flex-wrap items-center justify-between gap-3 md:flex">
        <div className="flex items-center gap-2">
          {hasPrevious ? (
            <Link href={`/?month=${previous}`} aria-label="Previous month" className="btn">
              ←
            </Link>
          ) : (
            <button disabled aria-label="Previous month" className="btn">
              ←
            </button>
          )}
          <h1 className="min-w-44 text-center text-lg font-semibold">{formatMonth(month)}</h1>
          {isValidMonth(next) && (
            <Link href={`/?month=${next}`} aria-label="Next month" className="btn">
              →
            </Link>
          )}
          {currentMonth && currentMonth !== month && (
            <Link href="/" className="btn">
              This month
            </Link>
          )}
          <span role="status" className="ml-2 text-sm text-gray-600">
            {busy ? "Saving…" : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select aria-label="Date to mark" value={day} onChange={(e) => setDay(e.target.value)} className="field">
            {dates.map((d) => (
              <option key={d} value={d}>
                {formatDate(d)}
                {d === today ? " (today)" : ""}
              </option>
            ))}
          </select>
          <button onClick={markEveryone} className="btn">
            Mark all present
          </button>
          <a href={`/api/export/month?month=${month}`} className="btn">
            Export .xlsx
          </a>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-6 text-gray-700">
          No employees yet.{" "}
          <Link href="/employees" className="font-medium text-blue-700 underline">
            Add employees
          </Link>{" "}
          to start marking attendance.
        </p>
      ) : (
        <>
          <div className="hidden md:block">
            <AttendanceGrid rows={rows} dates={dates} today={today} marks={marks} onSetMark={setMark} />
            <ul aria-label="Legend" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-700">
              {MARKS.map((m) => (
                <li key={m} className="flex items-center gap-1.5">
                  <span className={`min-w-8 rounded px-1.5 py-0.5 text-center text-xs font-semibold ${MARK_CLASSES[m]}`}>
                    {m}
                  </span>
                  {MARK_LABELS[m]}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-gray-600">
              Click a cell to choose a mark, or move with the arrow keys and type P, A, D (half day), L, W (weekly off)
              or H. Backspace clears.
            </p>
          </div>
          <div className="md:hidden">
            <DayView
              rows={rows}
              dates={dates}
              day={day}
              today={today}
              startDate={startDate}
              marks={marks}
              busy={busy}
              onDayChange={setDay}
              onSetMark={setMark}
              onMarkAll={markEveryone}
            />
          </div>
        </>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </>
  );
}
