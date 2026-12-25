"use server";

import * as attendance from "@/lib/attendance";
import { runAction } from "@/lib/action";
import { getDb } from "@/lib/db";
import * as employees from "@/lib/employees";
import { getEnv } from "@/lib/env";
import {
  bulkAddSchema,
  employeeSchema,
  markAllSchema,
  moveEmployeeSchema,
  setActiveSchema,
  setMarkSchema,
  undoMarkAllSchema,
  updateEmployeeSchema,
} from "@/lib/validation";

export async function setMarkAction(input: unknown) {
  return runAction(setMarkSchema, input, async (data) => attendance.setMark(await getDb(), getEnv().startDate, data));
}

export async function markAllPresentAction(input: unknown) {
  return runAction(markAllSchema, input, async ({ date }) =>
    attendance.markAllPresent(await getDb(), getEnv().startDate, date),
  );
}

export async function undoMarkAllPresentAction(input: unknown) {
  return runAction(undoMarkAllSchema, input, async ({ date, employeeIds }) =>
    attendance.undoMarkAllPresent(await getDb(), date, employeeIds),
  );
}

export async function addEmployeeAction(input: unknown) {
  return runAction(employeeSchema, input, async (data) => employees.addEmployee(await getDb(), data));
}

export async function updateEmployeeAction(input: unknown) {
  return runAction(updateEmployeeSchema, input, async (data) => employees.updateEmployee(await getDb(), data));
}

export async function bulkAddEmployeesAction(input: unknown) {
  return runAction(bulkAddSchema, input, async ({ names }) => employees.addEmployees(await getDb(), names));
}

export async function moveEmployeeAction(input: unknown) {
  return runAction(moveEmployeeSchema, input, async ({ id, direction }) => employees.moveEmployee(await getDb(), id, direction));
}

export async function setEmployeeActiveAction(input: unknown) {
  return runAction(setActiveSchema, input, async ({ id, active }) => employees.setEmployeeActive(await getDb(), id, active));
}
