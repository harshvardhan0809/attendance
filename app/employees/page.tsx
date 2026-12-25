import type { Metadata } from "next";
import { EmployeeManager } from "@/components/employee-manager";
import { PageShell } from "@/components/page-shell";
import { getDb } from "@/lib/db";
import { listEmployees } from "@/lib/employees";
import { requireLogin } from "@/lib/session";

export const metadata: Metadata = { title: "Employees" };

export default async function EmployeesPage() {
  await requireLogin();
  const people = (await listEmployees(await getDb())).map(({ id, name, employeeCode, department, active }) => ({
    id,
    name,
    employeeCode,
    department,
    active,
  }));
  return (
    <PageShell>
      <EmployeeManager employees={people} />
    </PageShell>
  );
}
