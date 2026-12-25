"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  addEmployeeAction,
  bulkAddEmployeesAction,
  moveEmployeeAction,
  setEmployeeActiveAction,
  updateEmployeeAction,
} from "@/app/actions";
import type { ActionResult } from "@/lib/action";
import { Notice, type NoticeData } from "./notice";

type Person = {
  id: number;
  name: string;
  employeeCode: string | null;
  department: string | null;
  active: boolean;
};

const readForm = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;

export function EmployeeManager({ employees }: { employees: Person[] }) {
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const focusNext = useRef<string[]>([]);

  const active = employees.filter((e) => e.active);
  const inactive = employees.filter((e) => !e.active);

  // Moving or closing a row can drop keyboard focus, so put it back.
  useEffect(() => {
    if (busy) return;
    const target = focusNext.current
      .map((id) => document.getElementById(id))
      .find((el) => el && !(el as HTMLButtonElement).disabled);
    focusNext.current = [];
    target?.focus();
  }, [employees, editing, busy]);

  async function run<T>(request: () => Promise<ActionResult<T>>, message: (data: T) => string | null) {
    setBusy(true);
    setNotice(null);
    let result: ActionResult<T>;
    try {
      result = await request();
    } catch {
      result = { ok: false, error: "The server could not be reached." };
    }
    setBusy(false);
    const text = result.ok ? message(result.data) : result.error;
    if (text) setNotice({ kind: result.ok ? "info" : "error", text });
    return result.ok;
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = readForm(form);
    if (await run(() => addEmployeeAction(values), () => `Added ${values.name.trim()}.`)) {
      form.reset();
      form.querySelector("input")?.focus();
    }
  }

  async function addMany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const ok = await run(
      () => bulkAddEmployeesAction(readForm(form)),
      ({ added, skipped }) =>
        `Added ${added.length}.` + (skipped.length ? ` Skipped names already on the list: ${skipped.join(", ")}.` : ""),
    );
    if (ok) form.reset();
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    if (await run(() => updateEmployeeAction({ ...values, id }), () => "Saved.")) stopEditing(id);
  }

  function stopEditing(id: number) {
    focusNext.current = [`edit-${id}`];
    setEditing(null);
  }

  function move(id: number, direction: "up" | "down") {
    focusNext.current = [`${direction}-${id}`, `${direction === "up" ? "down" : "up"}-${id}`];
    run(() => moveEmployeeAction({ id, direction }), () => null);
  }

  function setActive(person: Person, next: boolean) {
    run(
      () => setEmployeeActiveAction({ id: person.id, active: next }),
      () => (next ? `${person.name} is active again.` : `${person.name} is now inactive. Their history is kept.`),
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-20">
      <h1 className="text-lg font-semibold">Employees</h1>

      <section aria-labelledby="add-heading" className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 id="add-heading" className="mb-3 font-medium">
          Add an employee
        </h2>
        <form onSubmit={add} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Fields />
          <button disabled={busy} className="btn btn-primary">
            Add
          </button>
        </form>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-blue-700">Paste many names</summary>
          <form onSubmit={addMany} className="mt-3 flex flex-col items-start gap-3">
            <label className="flex w-full flex-col gap-1 text-sm font-medium">
              Names, one per line
              <textarea name="names" rows={6} required className="field py-2" />
            </label>
            <button disabled={busy} className="btn">
              Add names
            </button>
          </form>
        </details>
      </section>

      <section aria-labelledby="active-heading">
        <h2 id="active-heading" className="mb-2 font-medium">
          Active ({active.length})
        </h2>
        {active.length === 0 && <p className="text-sm text-gray-600">No active employees.</p>}
        <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white empty:hidden">
          {active.map((person, i) => (
            <li key={person.id} className="p-3">
              {editing === person.id ? (
                <form
                  onSubmit={(event) => saveEdit(event, person.id)}
                  onKeyDown={(event) => event.key === "Escape" && stopEditing(person.id)}
                  className="flex flex-col gap-3 sm:flex-row sm:items-end"
                >
                  <Fields person={person} />
                  <div className="flex gap-2">
                    <button disabled={busy} className="btn btn-primary">
                      Save
                    </button>
                    <button type="button" onClick={() => stopEditing(person.id)} className="btn">
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    id={`up-${person.id}`}
                    aria-label={`Move ${person.name} up`}
                    disabled={busy || i === 0}
                    onClick={() => move(person.id, "up")}
                    className="btn"
                  >
                    ↑
                  </button>
                  <button
                    id={`down-${person.id}`}
                    aria-label={`Move ${person.name} down`}
                    disabled={busy || i === active.length - 1}
                    onClick={() => move(person.id, "down")}
                    className="btn"
                  >
                    ↓
                  </button>
                  <PersonText person={person} />
                  <button id={`edit-${person.id}`} onClick={() => setEditing(person.id)} className="btn">
                    Edit<span className="sr-only"> {person.name}</span>
                  </button>
                  <button disabled={busy} onClick={() => setActive(person, false)} className="btn">
                    Deactivate<span className="sr-only"> {person.name}</span>
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {inactive.length > 0 && (
        <section aria-labelledby="inactive-heading">
          <h2 id="inactive-heading" className="mb-2 font-medium">
            Inactive ({inactive.length})
          </h2>
          <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
            {inactive.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center gap-2 p-3">
                <PersonText person={person} />
                <button disabled={busy} onClick={() => setActive(person, true)} className="btn">
                  Reactivate<span className="sr-only"> {person.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}

function PersonText({ person }: { person: Person }) {
  const details = [person.employeeCode, person.department].filter(Boolean).join(" · ");
  return (
    <div className="min-w-32 flex-1 px-1 break-words">
      <p className="font-medium">{person.name}</p>
      {details && <p className="text-sm text-gray-600">{details}</p>}
    </div>
  );
}

function Fields({ person }: { person?: Person }) {
  const field = "flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium";
  return (
    <>
      <label className={field}>
        Name
        <input name="name" required maxLength={80} autoFocus={!!person} defaultValue={person?.name} className="field w-full" />
      </label>
      <label className={field}>
        Code (optional)
        <input name="employeeCode" maxLength={40} defaultValue={person?.employeeCode ?? ""} className="field w-full" />
      </label>
      <label className={field}>
        Department (optional)
        <input name="department" maxLength={40} defaultValue={person?.department ?? ""} className="field w-full" />
      </label>
    </>
  );
}
