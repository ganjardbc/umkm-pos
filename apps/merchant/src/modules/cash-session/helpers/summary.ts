export type Money = string | number | null | undefined;

export interface ClosedSessionSummary {
  opening_cash: Money;
  closing_cash: Money;
  expected_cash: Money;
  cash_difference: Money;
  total_cash_in?: Money;
  total_cash_out?: Money;
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;

export const formatCash = (value: Money): string => {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '-';
  const n = Number(value);
  return `${n < 0 ? '-' : ''}Rp${Math.abs(n).toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
};

/** Cash sales are derived: expected = opening + cash sales + cash in - cash out. */
export const calcCashSales = (s: ClosedSessionSummary): number | null => {
  if (s.expected_cash === null || s.expected_cash === undefined || s.expected_cash === '') return null;
  const expected = Number(s.expected_cash);
  const opening = Number(s.opening_cash ?? 0);
  const totalIn = Number(s.total_cash_in ?? 0);
  const totalOut = Number(s.total_cash_out ?? 0);
  if (Number.isNaN(expected) || Number.isNaN(opening)) return null;
  return roundMoney(expected - opening - totalIn + totalOut);
};

export const closeSummary = (s: ClosedSessionSummary): [string, string][] => {
  const totalIn = Number(s.total_cash_in ?? 0);
  const totalOut = Number(s.total_cash_out ?? 0);
  const sales = calcCashSales(s);
  return [
    ['Kas Awal', formatCash(s.opening_cash)],
    ['Penjualan Tunai', formatCash(sales)],
    ['Kas Masuk', formatCash(totalIn)],
    ['Kas Keluar', formatCash(totalOut)],
    ['Kas Seharusnya', formatCash(s.expected_cash)],
    ['Kas Akhir', formatCash(s.closing_cash)],
    ['Selisih', formatCash(s.cash_difference)],
  ];
};

/** A UI hint only: 0 is exact, up to Rp5.000 small, above that big. Null while unknown. */
export const differenceSeverity = (value: Money): 'success' | 'warn' | 'danger' | null => {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return null;
  const diff = Math.abs(Number(value));
  if (diff === 0) return 'success';
  return diff <= 5000 ? 'warn' : 'danger';
};

export const differenceLabel = (value: Money): string => {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return 'Selisih Kas';
  const diff = Number(value);
  if (diff === 0) return 'Kas Sesuai (Pas)';
  return diff > 0 ? 'Selisih Lebih' : 'Selisih Kurang';
};

export const differenceDisplay = (value: Money): string => {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '-';
  const diff = Number(value);
  if (diff === 0) return formatCash(0);
  return `${diff > 0 ? '+' : '−'}${formatCash(Math.abs(diff))}`;
};

export const formatSessionDuration = (start: string, nowMs: number): string => {
  const startMs = new Date(start).getTime();
  if (Number.isNaN(startMs)) return '0 menit';
  const minutes = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} jam ${minutes % 60} menit` : `${minutes} menit`;
};

/** A session still open 12 hours or longer was most likely forgotten. */
export const isSessionOverdue = (start: string, nowMs: number): boolean => {
  const startMs = new Date(start).getTime();
  if (Number.isNaN(startMs)) return false;
  return nowMs - startMs >= 12 * 3600000;
};
