import { show, type Money } from '../../shift/helpers/summary.ts';

export type DailyShiftTotals = {
  opening_cash?: Money;
  cash_sales?: Money;
  cash_in?: Money;
  cash_out?: Money;
  expected_cash?: Money;
  closing_cash?: Money;
  cash_difference?: Money;
  transactions?: number;
};

/** Mirrors the web's ShiftDaily.vue totalCards. */
export function dailyShiftTotals(t: DailyShiftTotals | null | undefined): [string, string][] {
  const s = t ?? {};
  return [
    ['Kas Awal', show(s.opening_cash)],
    ['Penjualan Tunai', show(s.cash_sales)],
    ['Kas Masuk', show(s.cash_in)],
    ['Kas Keluar', show(s.cash_out)],
    ['Kas Seharusnya', show(s.expected_cash)],
    ['Kas Akhir', show(s.closing_cash)],
    ['Selisih', show(s.cash_difference)],
    ['Transaksi', String(s.transactions ?? 0)],
  ];
}

export function formatDailyShiftShare(outletName: string, date: string, totals: [string, string][]): string {
  return [`Laporan Harian Kasir - ${outletName} - ${date}`, ...totals.map(([label, value]) => `${label}: ${value}`)].join('\n');
}
