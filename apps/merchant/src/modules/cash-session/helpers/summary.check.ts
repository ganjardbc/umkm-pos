import assert from 'node:assert/strict';
import {
  calcCashSales,
  closeSummary,
  differenceDisplay,
  differenceLabel,
  differenceSeverity,
  formatCash,
  formatSessionDuration,
  isSessionOverdue,
} from './summary.ts';

const rows = Object.fromEntries(
  closeSummary({
    opening_cash: '100000',
    closing_cash: '150000',
    expected_cash: '155000',
    cash_difference: '-5000',
    total_cash_in: 20000,
    total_cash_out: 10000,
  }),
);
assert.equal(rows['Penjualan Tunai'], 'Rp45.000');
assert.equal(rows['Selisih'], '-Rp5.000');
assert.equal(calcCashSales({ opening_cash: 0, closing_cash: null, expected_cash: null, cash_difference: null }), null);
assert.equal(
  Object.fromEntries(
    closeSummary({ opening_cash: 0, closing_cash: null, expected_cash: null, cash_difference: null }),
  )['Selisih'],
  '-',
);

assert.equal(formatCash(0), 'Rp0');
assert.equal(formatCash(null), '-');
assert.equal(formatCash(-1500), '-Rp1.500');

assert.equal(differenceSeverity('0'), 'success');
assert.equal(differenceSeverity('-5000'), 'warn');
assert.equal(differenceSeverity(6000), 'danger');
assert.equal(differenceSeverity(null), null);

assert.equal(differenceLabel(0), 'Kas Sesuai (Pas)');
assert.equal(differenceLabel(2000), 'Selisih Lebih');
assert.equal(differenceLabel(-2000), 'Selisih Kurang');
assert.equal(differenceLabel(null), 'Selisih Kas');

assert.equal(differenceDisplay(0), 'Rp0');
assert.equal(differenceDisplay(2000), '+Rp2.000');
assert.equal(differenceDisplay(-2000), '−Rp2.000');
assert.equal(differenceDisplay(null), '-');

assert.equal(formatSessionDuration('2026-01-01T00:00:00Z', Date.parse('2026-01-01T01:05:00Z')), '1 jam 5 menit');
assert.equal(formatSessionDuration('2026-01-01T00:00:00Z', Date.parse('2026-01-01T00:45:00Z')), '45 menit');

assert.equal(isSessionOverdue('2026-01-01T00:00:00Z', Date.parse('2026-01-01T11:59:00Z')), false);
assert.equal(isSessionOverdue('2026-01-01T00:00:00Z', Date.parse('2026-01-01T12:00:00Z')), true);

console.log('merchant cash session summary ok');
