import { show, type Money } from '../../cash-session/helpers/summary.ts';

export type DailyCashTotals = {
  opening_cash?: Money;
  cash_sales?: Money;
  cash_in?: Money;
  cash_out?: Money;
  expected_cash?: Money;
  closing_cash?: Money;
  cash_difference?: Money;
  transactions?: number;
};

/** Mirrors the totals of the web's daily cashier report. */
export function dailyCashTotals(t: DailyCashTotals | null | undefined): [string, string][] {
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

export function formatDailyCashShare(outletName: string, date: string, totals: [string, string][]): string {
  return [`Laporan Harian Kasir - ${outletName} - ${date}`, ...totals.map(([label, value]) => `${label}: ${value}`)].join('\n');
}
