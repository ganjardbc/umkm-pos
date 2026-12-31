import { money, rupiah } from '../../../helpers/format.ts';
// Pure cash session figures, ported from the web's cash-session summary.

export type Money = string | number | null | undefined;

export type Closed = {
  opening_cash: Money;
  closing_cash: Money;
  expected_cash: Money;
  cash_difference: Money;
  total_cash_in?: Money;
  total_cash_out?: Money;
};

export const show = (value: Money) => (value === null || value === undefined ? '-' : rupiah(value));

/** Cash sales are derived: expected = opening + cash sales + cash in - cash out. */
export function closeSummary(s: Closed): [string, string][] {
  const totalIn = Number(s.total_cash_in ?? 0);
  const totalOut = Number(s.total_cash_out ?? 0);
  const sales =
    s.expected_cash == null ? null : money(Number(s.expected_cash) - Number(s.opening_cash ?? 0) - totalIn + totalOut);
  return [
    ['Kas Awal', show(s.opening_cash)],
    ['Penjualan Tunai', show(sales)],
    ['Kas Masuk', show(totalIn)],
    ['Kas Keluar', show(totalOut)],
    ['Kas Seharusnya', show(s.expected_cash)],
    ['Kas Akhir', show(s.closing_cash)],
    ['Selisih', show(s.cash_difference)],
  ];
}

/** A UI hint only: 0 is exact, up to Rp5.000 small, above that big. Null while unknown. */
export function differenceSeverity(value: Money) {
  if (value === null || value === undefined) return null;
  const diff = Math.abs(Number(value));
  if (diff === 0) return 'success';
  return diff <= 5000 ? 'warn' : 'danger';
}

export function duration(start: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - new Date(start).getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} jam ${minutes % 60} menit` : `${minutes} menit`;
}

/** A session still open this long was most likely forgotten. */
export const isOverdue = (start: string, now: number) => now - new Date(start).getTime() >= 12 * 3600000;

export function differenceLabel(value: Money) {
  if (value === null || value === undefined) return 'Selisih Kas';
  const diff = Number(value);
  return diff === 0 ? 'Kas Sesuai (Pas)' : diff > 0 ? 'Selisih Lebih' : 'Selisih Kurang';
}

export function differenceDisplay(value: Money) {
  if (value === null || value === undefined) return '-';
  const diff = Number(value);
  return diff === 0 ? rupiah(0) : `${diff > 0 ? '+' : '−'}${rupiah(Math.abs(diff))}`;
}

/** History filters the list endpoint lacks, with the web's rules: whole days, either end optional. */
export function matchesHistory(
  session: { opened_at: string; cash_difference: Money },
  { from, to }: { from: Date | null; to: Date | null },
  onlyDifference: boolean,
) {
  if (onlyDifference && !Number(session.cash_difference ?? 0)) return false;
  const start = new Date(session.opened_at).getTime();
  if (from && start < new Date(from).setHours(0, 0, 0, 0)) return false;
  return !to || start <= new Date(to).setHours(23, 59, 59, 999);
}
