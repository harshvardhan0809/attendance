import { getMonthRows } from "@/lib/attendance";
import { visibleDates, monthOf } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { isLoggedIn } from "@/lib/session";
import { monthSchema } from "@/lib/validation";
import { monthWorkbook, xlsxResponse } from "@/lib/xlsx";

export async function GET(request: Request) {
  if (!(await isLoggedIn())) return Response.json({ error: "Not logged in." }, { status: 401 });
  const { startDate } = getEnv();
  const parsed = monthSchema
    .refine((m) => m >= monthOf(startDate), `Attendance starts on ${startDate}.`)
    .safeParse(new URL(request.url).searchParams.get("month"));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const month = parsed.data;
  const rows = await getMonthRows(await getDb(), month, startDate);
  return xlsxResponse(await monthWorkbook(month, visibleDates(month, startDate), rows), `attendance-${month}.xlsx`);
}
