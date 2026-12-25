// Plain calendar dates as "YYYY-MM-DD" strings and months as "YYYY-MM".
// Zero-padded strings sort correctly, so they are compared with < and >.
// No Date object is ever built from one, so no time zone can shift a day.

export type MonthKey = string;
export type DateKey = string;

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

export function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(month: MonthKey) {
  const [y, m] = month.split("-").map(Number);
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

/** Years are limited to 2000-2999 so month arithmetic always stays four digits. */
export function isValidMonth(value: string) {
  return /^2\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const month = value.slice(0, 7);
  const day = Number(value.slice(8));
  return isValidMonth(month) && day >= 1 && day <= daysInMonth(month);
}

export const monthOf = (date: DateKey): MonthKey => date.slice(0, 7);
export const dayOf = (date: DateKey) => Number(date.slice(8));
export const firstDate = (month: MonthKey): DateKey => `${month}-01`;
export const lastDate = (month: MonthKey): DateKey => `${month}-${pad(daysInMonth(month))}`;

export function addMonths(month: MonthKey, count: number): MonthKey {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + count;
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`;
}

export function addDays(date: DateKey, count: 1 | -1): DateKey {
  const month = monthOf(date);
  const day = dayOf(date) + count;
  if (day < 1) return lastDate(addMonths(month, -1));
  if (day > daysInMonth(month)) return firstDate(addMonths(month, 1));
  return `${month}-${pad(day)}`;
}

/** Day of week by Sakamoto's method: 0 = Sunday. */
export function weekdayIndex(date: DateKey) {
  const [y0, m, d] = date.split("-").map(Number);
  const offsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  const y = m < 3 ? y0 - 1 : y0;
  return (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + offsets[m - 1] + d) % 7;
}

export const weekday = (date: DateKey) => WEEKDAYS[weekdayIndex(date)];

/** The dates of a month that attendance covers, i.e. none before startDate. */
export function visibleDates(month: MonthKey, startDate: DateKey): DateKey[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${pad(i + 1)}`)
    .filter((date) => date >= startDate);
}

export function monthsBetween(from: DateKey, to: DateKey): MonthKey[] {
  const months: MonthKey[] = [];
  for (let m = monthOf(from); m <= monthOf(to); m = addMonths(m, 1)) months.push(m);
  return months;
}

export function formatMonth(month: MonthKey) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function formatShortMonth(month: MonthKey) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${y}`;
}

/** e.g. "Sun 20 Dec 2026" */
export function formatDate(date: DateKey) {
  return `${weekday(date)} ${dayOf(date)} ${formatShortMonth(monthOf(date))}`;
}

/** Today's calendar date in India, whatever time zone the server runs in. */
export function todayInKolkata(now: Date = new Date()): DateKey {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The month the grid opens on: the current one, but never before the start. */
export function defaultMonth(startDate: DateKey, today: DateKey): MonthKey {
  return today < startDate ? monthOf(startDate) : monthOf(today);
}

/** Default summary range: from the start date to the end of the second month after it. */
export function defaultRange(startDate: DateKey) {
  return { from: startDate, to: lastDate(addMonths(monthOf(startDate), 2)) };
}
