"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { markAllPresentAction, setMarkAction, undoMarkAllPresentAction } from "@/app/actions";
import type { ActionResult } from "@/lib/action";
import type { Row } from "@/lib/attendance";
import type { DateKey } from "@/lib/dates";
import type { Mark } from "@/lib/marks";

export type MarkTable = Record<number, Record<DateKey, Mark>>;

async function send<T>(request: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await request;
  } catch {
    return { ok: false, error: "The server could not be reached." };
  }
}

/** Marks shown on screen, saved as they change and restored when a save fails. */
export function useMarks(rows: Row[]) {
  const initial = (): MarkTable => Object.fromEntries(rows.map((r) => [r.id, r.marks]));
  const [marks, setMarks] = useState(initial);
  const [saving, setSaving] = useState(0);
  // What the server is known to hold, and the newest unfinished save per cell.
  const saved = useRef(new Map<string, Mark>(rows.flatMap((r) => Object.entries(r.marks).map(([d, m]) => [`${r.id}|${d}`, m] as const))));
  const newest = useRef(new Map<string, number>());
  const counter = useRef(0);

  const show = useCallback((id: number, date: DateKey, mark: Mark | null) => {
    setMarks((all) => {
      const row = { ...all[id] };
      if (mark) row[date] = mark;
      else delete row[date];
      return { ...all, [id]: row };
    });
  }, []);

  const remember = useCallback((key: string, mark: Mark | null) => {
    if (mark) saved.current.set(key, mark);
    else saved.current.delete(key);
  }, []);

  /** Returns an error message, or null once saved. */
  const save = useCallback(
    async (id: number, date: DateKey, mark: Mark | null): Promise<string | null> => {
      const key = `${id}|${date}`;
      const ticket = ++counter.current;
      newest.current.set(key, ticket);
      show(id, date, mark);
      setSaving((n) => n + 1);
      const result = await send(setMarkAction({ employeeId: id, date, status: mark }));
      setSaving((n) => n - 1);
      if (result.ok) remember(key, mark);
      if (newest.current.get(key) === ticket) {
        newest.current.delete(key);
        if (!result.ok) show(id, date, saved.current.get(key) ?? null);
      }
      return result.ok ? null : result.error;
    },
    [remember, show],
  );

  /** Applies a change the server made to several people on one date. */
  const applyMany = useCallback(
    (ids: number[], date: DateKey, mark: Mark | null) => {
      for (const id of ids) {
        const key = `${id}|${date}`;
        remember(key, mark);
        if (!newest.current.has(key)) show(id, date, mark);
      }
    },
    [remember, show],
  );

  const markAll = useCallback(
    async (date: DateKey) => {
      setSaving((n) => n + 1);
      const result = await send(markAllPresentAction({ date }));
      setSaving((n) => n - 1);
      if (result.ok) applyMany(result.data, date, "P");
      return result;
    },
    [applyMany],
  );

  const undoMarkAll = useCallback(
    async (date: DateKey, employeeIds: number[]) => {
      setSaving((n) => n + 1);
      const result = await send(undoMarkAllPresentAction({ date, employeeIds }));
      setSaving((n) => n - 1);
      if (result.ok) applyMany(result.data, date, null);
      return result;
    },
    [applyMany],
  );

  const busy = saving > 0;
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  return { marks, busy, save, markAll, undoMarkAll };
}
