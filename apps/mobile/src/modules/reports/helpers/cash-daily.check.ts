import assert from 'node:assert/strict';

import { dailyCashTotals, formatDailyCashShare } from './cash-daily.ts';

const cards = dailyCashTotals({
  opening_cash: 100000,
  cash_sales: 250000,
  cash_in: 10000,
  cash_out: 20000,
  expected_cash: 340000,
  closing_cash: 340000,
  cash_difference: 0,
  transactions: 12,
});
const map = Object.fromEntries(cards);
assert.equal(map['Kas Awal'], 'Rp100.000');
assert.equal(map['Penjualan Tunai'], 'Rp250.000');
assert.equal(map['Selisih'], 'Rp0');
assert.equal(map['Transaksi'], '12');

const empty = Object.fromEntries(dailyCashTotals(null));
assert.equal(empty['Kas Awal'], '-');
assert.equal(empty['Transaksi'], '0');

const text = formatDailyCashShare('Outlet Utama', '2026-12-29', cards);
assert.ok(text.startsWith('Laporan Harian Kasir - Outlet Utama - 2026-12-29\n'));
assert.ok(text.includes('Transaksi: 12'));
console.log('cash daily report ok');
