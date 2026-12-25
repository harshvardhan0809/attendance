import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { getSummary } from "@/lib/attendance";
import { defaultRange, formatShortMonth } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { attendanceRate, formatRate } from "@/lib/marks";
import { requireLogin } from "@/lib/session";
import { rangeSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Summary" };

const CELL = "border-b border-gray-200 px-3 py-2 text-center whitespace-nowrap tabular-nums";
const NAME = "sticky left-0 z-10 border-b border-gray-200 px-3 py-2 text-left font-medium max-w-48 break-words";

export default async function SummaryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireLogin();
  const params = await searchParams;
  const { startDate } = getEnv();
  const fallback = defaultRange(startDate);
  const text = (value: string | string[] | undefined, other: string) => (typeof value === "string" ? value : other);
  const range = { from: text(params.from, fallback.from), to: text(params.to, fallback.to) };
  const parsed = rangeSchema(startDate).safeParse(range);

  const summary = parsed.success ? await getSummary(await getDb(), range.from, range.to) : null;

  return (
    <PageShell>
      <h1 className="mb-4 text-lg font-semibold">Summary</h1>
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          From
          <input key={range.from} type="date" name="from" required min={startDate} defaultValue={range.from} className="field" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          To
          <input key={range.to} type="date" name="to" required min={startDate} defaultValue={range.to} className="field" />
        </label>
        <button className="btn btn-primary">Show</button>
        {parsed.success && (
          <a href={`/api/export/summary?from=${range.from}&to=${range.to}`} className="btn">
            Export .xlsx
          </a>
        )}
      </form>
      {summary ? (
        <SummaryTable {...summary} />
      ) : (
        <p role="alert" className="rounded-md bg-red-100 px-3 py-2 text-sm text-red-900">
          {parsed.error?.issues[0].message}
        </p>
      )}
    </PageShell>
  );
}

function SummaryTable({ months, rows }: Awaited<ReturnType<typeof getSummary>>) {
  if (rows.length === 0) return <p className="text-gray-700">No employees to show for these dates.</p>;
  return (
    <>
      <div
        tabIndex={0}
        role="region"
        aria-label="Summary table"
        className="w-fit max-w-full overflow-x-auto rounded-lg border border-gray-300 bg-white"
      >
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-gray-700">
              <th scope="col" className={`${NAME} bg-gray-100`}>
                Employee
              </th>
              {months.map((m) => (
                <th key={m} scope="col" className={`${CELL} bg-gray-100 font-medium`}>
                  {formatShortMonth(m)}
                </th>
              ))}
              {["Total worked", "Absent (A)", "Leave (L)", "Half days (HD)", "Attendance %"].map((h) => (
                <th key={h} scope="col" className={`${CELL} bg-gray-100 font-medium`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className={`${NAME} bg-white`}>
                  {row.name}
                  {!row.active && <span className="ml-1 text-xs font-normal text-gray-600">(inactive)</span>}
                </th>
                {months.map((m) => (
                  <td key={m} className={CELL}>
                    {row.byMonth[m]}
                  </td>
                ))}
                <td className={`${CELL} font-semibold`}>{row.worked}</td>
                <td className={CELL}>{row.counts.A}</td>
                <td className={CELL}>{row.counts.L}</td>
                <td className={CELL}>{row.counts.HD}</td>
                <td className={`${CELL} font-semibold`}>{formatRate(attendanceRate(row.counts))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-gray-600">
        Month columns show days worked: P plus half of HD. Attendance % is days worked divided by P + HD + A + L. Weekly
        offs, holidays and blank days are not counted.
      </p>
    </>
  );
}
