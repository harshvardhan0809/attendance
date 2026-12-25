import type { Metadata } from "next";
import { AttendanceBoard } from "@/components/attendance-board";
import { PageShell } from "@/components/page-shell";
import { getMonthRows } from "@/lib/attendance";
import { defaultMonth, isValidMonth, monthOf, todayInKolkata, visibleDates } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { requireLogin } from "@/lib/session";

export const metadata: Metadata = { title: { absolute: "Attendance" } };

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireLogin();
  const params = await searchParams;
  const { startDate } = getEnv();
  const today = todayInKolkata();

  const requested = params.month;
  const month =
    typeof requested === "string" && isValidMonth(requested) && requested >= monthOf(startDate)
      ? requested
      : defaultMonth(startDate, today);
  const dates = visibleDates(month, startDate);
  const initialDay = [params.day, today].find((d): d is string => typeof d === "string" && dates.includes(d)) ?? dates[0];

  const rows = await getMonthRows(await getDb(), month, startDate);

  return (
    <PageShell>
      <AttendanceBoard
        key={month}
        month={month}
        dates={dates}
        startDate={startDate}
        today={today}
        initialDay={initialDay}
        rows={rows}
      />
    </PageShell>
  );
}
