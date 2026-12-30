import assert from 'node:assert/strict';

import { cashReason, closeSummary, differenceSeverity, duration, isOverdue, matchesHistory } from './summary.ts';

const rows = Object.fromEntries(
  closeSummary({ opening_cash: '100000', closing_cash: '150000', expected_cash: '155000', cash_difference: '-5000', total_cash_in: 20000, total_cash_out: 10000 }),
);
assert.equal(rows['Penjualan Tunai'], 'Rp45.000');
assert.equal(rows['Selisih'], '-Rp5.000');
assert.equal(Object.fromEntries(closeSummary({ opening_cash: 0, closing_cash: null, expected_cash: null, cash_difference: null }))['Selisih'], '-');
assert.equal(cashReason('out', 'beli_bahan', '  '), 'Beli bahan');
assert.equal(cashReason('out', 'lainnya', ''), '');
assert.equal(cashReason('in', '', ' modal '), 'modal');
assert.equal(differenceSeverity('0'), 'success');
assert.equal(differenceSeverity('-5000'), 'warn');
assert.equal(differenceSeverity(6000), 'danger');
assert.equal(differenceSeverity(null), null);
assert.equal(duration('2026-01-01T00:00:00Z', Date.parse('2026-01-01T01:05:00Z')), '1 jam 5 menit');
const old = { start_time: new Date(2026, 0, 3, 8).toISOString(), cash_difference: '0' };
const any = { from: null, to: null };
assert.equal(matchesHistory(old, any, false), true);
assert.equal(matchesHistory(old, { from: new Date(2026, 0, 3, 23), to: null }, false), true);
assert.equal(matchesHistory(old, { from: new Date(2026, 0, 4), to: null }, false), false);
assert.equal(matchesHistory(old, { from: null, to: new Date(2026, 0, 3) }, false), true);
assert.equal(matchesHistory(old, { from: null, to: new Date(2026, 0, 2) }, false), false);
assert.equal(matchesHistory(old, any, true), false);
assert.equal(isOverdue('2026-01-01T00:00:00Z', Date.parse('2026-01-01T11:59:00Z')), false);
assert.equal(isOverdue('2026-01-01T00:00:00Z', Date.parse('2026-01-01T12:00:00Z')), true);
console.log('shift summary ok');
