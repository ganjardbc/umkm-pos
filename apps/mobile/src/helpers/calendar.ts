export type Range = { from: Date | null; to: Date | null };

/** Local calendar date YYYY-MM-DD (toISOString shifts to UTC). */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const sameDay = (a: Date | null | undefined, b: Date | null | undefined) =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Inclusive range ending at `now` (e.g. `days = 30` matches the web's last-30-days default). */
export function lastDays(days: number, now = new Date()): { from: Date; to: Date } {
  const to = startOfDay(now);
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - days);
  return { from, to };
}

/** The first of this month up to today. */
export function thisMonth(now = new Date()): { from: Date; to: Date } {
  return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: startOfDay(now) };
}

/** The days of a month as a Sunday-first grid; null pads the first week. */
export function monthCells(year: number, month: number): (Date | null)[] {
  const lead = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1))];
}

/** First tap starts a range, the second ends it; an earlier day starts over. */
export function pickDay({ from, to }: Range, day: Date): Range {
  return !from || to || day < from ? { from: day, to: null } : { from, to: day };
}
