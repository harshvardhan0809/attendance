"use client";

import { memo, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Row } from "@/lib/attendance";
import { dayOf, formatDate, weekday, type DateKey } from "@/lib/dates";
import {
  countMarks,
  daysWorked,
  MARK_CLASSES,
  MARK_KEYS,
  MARK_LABELS,
  MARKS,
  peoplePresent,
  type Mark,
} from "@/lib/marks";
import { MarkPicker } from "./mark-picker";
import type { MarkTable } from "./use-marks";

type Cell = { r: number; c: number };

const CELL = "h-9 border-b border-r border-gray-200 text-center text-xs";
const HEAD = "bg-gray-100 font-medium text-gray-700";
const NAME = "sticky left-0 w-40 min-w-40 max-w-40 border-r border-b border-gray-300 px-3 text-left text-sm";

type Props = {
  rows: Row[];
  dates: DateKey[];
  today: DateKey;
  marks: MarkTable;
  onSetMark: (row: Row, date: DateKey, mark: Mark | null) => void;
};

export function AttendanceGrid({ rows, dates, today, marks, onSetMark }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Cell>({ r: 0, c: Math.max(0, dates.indexOf(today)) });
  const [picker, setPicker] = useState<(Cell & { rect: DOMRect }) | null>(null);

  const cellElement = ({ r, c }: Cell) =>
    scroller.current?.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`) ?? null;

  // Bring today's column into view when the month opens.
  useEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector<HTMLElement>("[data-today]");
    if (box && column) box.scrollLeft = column.offsetLeft - box.clientWidth / 2;
  }, []);

  function openPicker(cell: Cell) {
    const element = cellElement(cell);
    if (!element) return;
    setActive(cell);
    setPicker({ ...cell, rect: element.getBoundingClientRect() });
  }

  function closePicker(refocus: boolean) {
    if (refocus && picker) cellElement(picker)?.focus();
    setPicker(null);
  }

  function choose({ r, c }: Cell, mark: Mark | null) {
    const row = rows[r];
    const date = dates[c];
    if ((marks[row.id]?.[date] ?? null) !== mark) onSetMark(row, date, mark);
  }

  const cellFrom = (target: EventTarget): Cell | null => {
    const td = (target as HTMLElement).closest<HTMLElement>("[data-c]");
    return td ? { r: Number(td.dataset.r), c: Number(td.dataset.c) } : null;
  };

  function onKeyDown(event: KeyboardEvent) {
    const cell = cellFrom(event.target);
    if (!cell || event.ctrlKey || event.metaKey || event.altKey) return;
    const { r, c } = cell;
    const lastRow = rows.length - 1;
    const lastColumn = dates.length - 1;
    const moves: Record<string, Cell> = {
      ArrowUp: { r: Math.max(0, r - 1), c },
      ArrowDown: { r: Math.min(lastRow, r + 1), c },
      ArrowLeft: { r, c: Math.max(0, c - 1) },
      ArrowRight: { r, c: Math.min(lastColumn, c + 1) },
      Home: { r, c: 0 },
      End: { r, c: lastColumn },
    };
    const mark = MARK_KEYS[event.key.toLowerCase()];
    if (moves[event.key]) cellElement(moves[event.key])?.focus();
    else if (mark) choose(cell, mark);
    else if (event.key === "Backspace" || event.key === "Delete") choose(cell, null);
    else if (event.key === "Enter" || event.key === " ") openPicker(cell);
    else return;
    event.preventDefault();
  }

  function onClick(event: MouseEvent) {
    const cell = cellFrom(event.target);
    if (cell) openPicker(cell);
  }

  return (
    <>
      <div
        ref={scroller}
        className="relative max-h-[calc(100dvh-15rem)] min-h-60 w-fit max-w-full scroll-pt-12 scroll-pb-10 scroll-pl-40 overflow-auto rounded-lg border border-gray-300 bg-white"
      >
        <table role="grid" aria-label="Attendance" className="border-separate border-spacing-0">
          <thead>
            <tr>
              <th scope="col" className={`${NAME} ${HEAD} top-0 z-30 h-12`}>
                Employee
              </th>
              {dates.map((date) => (
                <th
                  key={date}
                  scope="col"
                  data-today={date === today ? "" : undefined}
                  aria-current={date === today ? "date" : undefined}
                  aria-label={formatDate(date)}
                  className={`${CELL} ${date === today ? "bg-gray-900 text-white" : HEAD} sticky top-0 z-20 w-10 min-w-10`}
                >
                  <span className="block font-normal">{weekday(date)}</span>
                  <span className="block text-sm font-semibold">{dayOf(date)}</span>
                </th>
              ))}
              {MARKS.map((m) => (
                <th
                  key={m}
                  scope="col"
                  aria-label={`${MARK_LABELS[m]} total`}
                  title={MARK_LABELS[m]}
                  className={`${CELL} ${HEAD} sticky top-0 z-20 w-9 min-w-9`}
                >
                  {m}
                </th>
              ))}
              <th scope="col" className={`${CELL} ${HEAD} sticky top-0 z-20 w-16 min-w-16`}>
                Days worked
              </th>
            </tr>
          </thead>
          <tbody
            onKeyDown={onKeyDown}
            onClick={onClick}
            onFocus={(event) => {
              const cell = cellFrom(event.target);
              if (cell) setActive(cell);
            }}
          >
            {rows.map((row, r) => (
              <GridRow
                key={row.id}
                row={row}
                r={r}
                dates={dates}
                today={today}
                marks={marks[row.id]}
                activeColumn={active.r === r ? active.c : null}
              />
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={`${NAME} ${HEAD} bottom-0 z-30 h-9`}>
                Present (P + HD)
              </th>
              {dates.map((date) => (
                <td key={date} className={`${CELL} ${HEAD} sticky bottom-0 z-20 tabular-nums`}>
                  {peoplePresent(countMarks(rows.map((row) => marks[row.id]?.[date])))}
                </td>
              ))}
              <td colSpan={MARKS.length + 1} className={`${CELL} ${HEAD} sticky bottom-0 z-20`} />
            </tr>
          </tfoot>
        </table>
      </div>
      {picker && (
        <MarkPicker
          anchor={picker.rect}
          label={`Mark for ${rows[picker.r].name}, ${formatDate(dates[picker.c])}`}
          current={marks[rows[picker.r].id]?.[dates[picker.c]] ?? null}
          onPick={(mark) => {
            choose(picker, mark);
            closePicker(true);
          }}
          onClose={closePicker}
        />
      )}
    </>
  );
}

type GridRowProps = {
  row: Row;
  r: number;
  dates: DateKey[];
  today: DateKey;
  marks: Record<DateKey, Mark> | undefined;
  activeColumn: number | null;
};

const GridRow = memo(function GridRow({ row, r, dates, today, marks = {}, activeColumn }: GridRowProps) {
  const counts = countMarks(dates.map((d) => marks[d]));
  return (
    <tr>
      <th scope="row" title={row.name} className={`${NAME} z-10 truncate bg-white font-medium`}>
        {row.name}
        {!row.active && <span className="ml-1 text-xs font-normal text-gray-600">(inactive)</span>}
      </th>
      {dates.map((date, c) => {
        const mark = marks[date];
        return (
          <td
            key={date}
            role="gridcell"
            data-r={r}
            data-c={c}
            tabIndex={activeColumn === c ? 0 : -1}
            aria-haspopup="menu"
            aria-label={`${row.name}, ${formatDate(date)}, ${mark ? MARK_LABELS[mark] : "blank"}`}
            className={`${CELL} cursor-pointer font-semibold select-none focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 ${
              mark ? MARK_CLASSES[mark] : date === today ? "bg-amber-50 hover:bg-gray-100" : "hover:bg-gray-100"
            } ${date === today ? "border-x-2 border-x-gray-900" : ""}`}
          >
            {mark}
          </td>
        );
      })}
      {MARKS.map((m) => (
        <td key={m} className={`${CELL} text-gray-700 tabular-nums`}>
          {counts[m]}
        </td>
      ))}
      <td className={`${CELL} font-semibold tabular-nums`}>{daysWorked(counts)}</td>
    </tr>
  );
});
