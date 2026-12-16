export type Range = { from: Date | null; to: Date | null };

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
