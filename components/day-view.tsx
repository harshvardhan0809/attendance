"use client";

import { useRouter } from "next/navigation";
import type { Row } from "@/lib/attendance";
import { addDays, formatDate, isValidMonth, monthOf, type DateKey } from "@/lib/dates";
import { countMarks, MARK_CLASSES, MARK_LABELS, MARKS, peoplePresent, type Mark } from "@/lib/marks";
import type { MarkTable } from "./use-marks";

type Props = {
  rows: Row[];
  dates: DateKey[];
  day: DateKey;
  today: DateKey;
  startDate: DateKey;
  marks: MarkTable;
  busy: boolean;
  onDayChange: (day: DateKey) => void;
  onSetMark: (row: Row, date: DateKey, mark: Mark | null) => void;
  onMarkAll: () => void;
};

/** The phone layout: one day at a time with large buttons. */
export function DayView({ rows, dates, day, today, startDate, marks, busy, onDayChange, onSetMark, onMarkAll }: Props) {
  const router = useRouter();
  const previous = addDays(day, -1);
  const next = addDays(day, 1);
  const go = (date: DateKey) => {
    if (dates.includes(date)) onDayChange(date);
    else router.push(`/?month=${monthOf(date)}&day=${date}`);
  };

  return (
    <>
      <div className="sticky top-0 z-10 -mx-3 mb-3 border-b border-gray-200 bg-gray-50 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <button
            aria-label="Previous day"
            disabled={previous < startDate}
            onClick={() => go(previous)}
            className="btn size-12 text-lg"
          >
            ←
          </button>
          <div className="text-center" aria-live="polite">
            <h1 className="font-semibold">{formatDate(day)}</h1>
            <p className="text-sm text-gray-600">
              {day === today ? "Today · " : ""}
              {peoplePresent(countMarks(rows.map((r) => marks[r.id]?.[day])))} present
              {busy ? " · Saving…" : ""}
            </p>
          </div>
          <button
            aria-label="Next day"
            disabled={!isValidMonth(monthOf(next))}
            onClick={() => go(next)}
            className="btn size-12 text-lg"
          >
            →
          </button>
        </div>
      </div>

      <div className="mb-3 flex gap-2">
        <button onClick={onMarkAll} className="btn min-h-12 flex-1">
          Mark all present
        </button>
        {day !== today && today >= startDate && (
          <button onClick={() => go(today)} className="btn min-h-12">
            Today
          </button>
        )}
        <a href={`/api/export/month?month=${monthOf(day)}`} className="btn min-h-12">
          Export month
        </a>
      </div>

      <ul className="flex flex-col gap-3 pb-20">
        {rows.map((row) => {
          const current = marks[row.id]?.[day] ?? null;
          return (
            <li key={row.id} className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
                <h2 className="min-w-0 font-medium break-words">
                  {row.name}
                  {!row.active && <span className="ml-1 text-sm font-normal text-gray-600">(inactive)</span>}
                </h2>
                {current && (
                  <button
                    onClick={() => onSetMark(row, day, null)}
                    aria-label={`Clear mark for ${row.name}`}
                    className="min-h-11 px-3 text-sm font-medium text-gray-700 underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div role="group" aria-label={`Mark for ${row.name}`} className="grid grid-cols-3 gap-2">
                {MARKS.map((mark) => (
                  <button
                    key={mark}
                    aria-pressed={current === mark}
                    onClick={() => current !== mark && onSetMark(row, day, mark)}
                    className={`flex h-14 flex-col items-center justify-center rounded-md border text-sm ${
                      current === mark
                        ? `${MARK_CLASSES[mark]} border-gray-900 ring-1 ring-gray-900`
                        : "border-gray-300 bg-white text-gray-800"
                    }`}
                  >
                    <span className="font-bold">{mark}</span>
                    <span className="text-xs">{MARK_LABELS[mark]}</span>
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
