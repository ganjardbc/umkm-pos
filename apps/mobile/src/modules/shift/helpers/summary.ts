import { money, rupiah } from '../../../helpers/format.ts';
// Pure shift figures, ported from the web's CashDialog and CashEntryDialog.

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

/** A shift still open this long was most likely forgotten. */
export const isOverdue = (start: string, now: number) => now - new Date(start).getTime() >= 12 * 3600000;

/** History filters the list endpoint lacks, with the web's rules: whole days, either end optional. */
export function matchesHistory(
  shift: { start_time: string; cash_difference: Money },
  { from, to }: { from: Date | null; to: Date | null },
  onlyDifference: boolean,
) {
  if (onlyDifference && !Number(shift.cash_difference ?? 0)) return false;
  const start = new Date(shift.start_time).getTime();
  if (from && start < new Date(from).setHours(0, 0, 0, 0)) return false;
  return !to || start <= new Date(to).setHours(23, 59, 59, 999);
}

// Codes match the API's shift-cash.constants.ts.
export const REASON_CODES = {
  in: [
    { value: 'modal_tambahan', label: 'Modal tambahan' },
    { value: 'kembalian', label: 'Uang kembalian' },
    { value: 'lainnya', label: 'Lainnya' },
  ],
  out: [
    { value: 'beli_bahan', label: 'Beli bahan' },
    { value: 'operasional', label: 'Biaya operasional' },
    { value: 'setoran_pemilik', label: 'Setoran ke pemilik' },
    { value: 'lainnya', label: 'Lainnya' },
  ],
};

/** Typed text wins; otherwise a specific category's label stands in as the reason. */
export function cashReason(type: 'in' | 'out', code: string, typed: string) {
  if (typed.trim()) return typed.trim();
  return code === 'lainnya' ? '' : (REASON_CODES[type].find((o) => o.value === code)?.label ?? '');
}
