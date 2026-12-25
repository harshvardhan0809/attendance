import { getSummary } from "@/lib/attendance";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { isLoggedIn } from "@/lib/session";
import { rangeSchema } from "@/lib/validation";
import { summaryWorkbook, xlsxResponse } from "@/lib/xlsx";

export async function GET(request: Request) {
  if (!(await isLoggedIn())) return Response.json({ error: "Not logged in." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const parsed = rangeSchema(getEnv().startDate).safeParse({ from: params.get("from"), to: params.get("to") });
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { from, to } = parsed.data;
  const { months, rows } = await getSummary(await getDb(), from, to);
  return xlsxResponse(await summaryWorkbook(from, to, months, rows), `attendance-summary-${from}-to-${to}.xlsx`);
}
