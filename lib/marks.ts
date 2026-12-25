export const MARKS = ["P", "A", "HD", "L", "WO", "H"] as const;
export type Mark = (typeof MARKS)[number];

export const MARK_LABELS: Record<Mark, string> = {
  P: "Present",
  A: "Absent",
  HD: "Half day",
  L: "Leave",
  WO: "Weekly off",
  H: "Holiday",
};

/** Single keys that set a mark in the grid. */
export const MARK_KEYS: Record<string, Mark> = { p: "P", a: "A", d: "HD", l: "L", w: "WO", h: "H" };

export const MARK_CLASSES: Record<Mark, string> = {
  P: "bg-green-200 text-green-950",
  A: "bg-red-200 text-red-950",
  HD: "bg-yellow-200 text-yellow-950",
  L: "bg-blue-200 text-blue-950",
  WO: "bg-gray-300 text-gray-900",
  H: "bg-purple-200 text-purple-950",
};

/** Same tints as MARK_CLASSES, for spreadsheet cells. */
export const MARK_FILLS: Record<Mark, string> = {
  P: "#BBF7D0",
  A: "#FECACA",
  HD: "#FEF08A",
  L: "#BFDBFE",
  WO: "#D1D5DB",
  H: "#E9D5FF",
};

export type Counts = Record<Mark, number>;

export function countMarks(marks: Iterable<Mark | null | undefined>): Counts {
  const counts: Counts = { P: 0, A: 0, HD: 0, L: 0, WO: 0, H: 0 };
  for (const mark of marks) if (mark) counts[mark] += 1;
  return counts;
}

export const daysWorked = (c: Counts) => c.P + 0.5 * c.HD;

/** Number of people who came in: a half day still counts as one person. */
export const peoplePresent = (c: Counts) => c.P + c.HD;

/** Fraction from 0 to 1, or null when no counted day exists. */
export function attendanceRate(c: Counts): number | null {
  const counted = c.P + c.HD + c.A + c.L;
  return counted === 0 ? null : daysWorked(c) / counted;
}

export function formatRate(rate: number | null) {
  return rate === null ? "-" : `${Math.round(rate * 1000) / 10}%`;
}
