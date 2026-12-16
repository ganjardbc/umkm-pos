import assert from 'node:assert/strict';

import { cashReason, closeSummary } from './summary.ts';

const rows = Object.fromEntries(
  closeSummary({ opening_cash: '100000', closing_cash: '150000', expected_cash: '155000', cash_difference: '-5000', total_cash_in: 20000, total_cash_out: 10000 }),
);
assert.equal(rows['Penjualan Tunai'], 'Rp45.000');
assert.equal(rows['Selisih'], '-Rp5.000');
assert.equal(Object.fromEntries(closeSummary({ opening_cash: 0, closing_cash: null, expected_cash: null, cash_difference: null }))['Selisih'], '-');
assert.equal(cashReason('out', 'beli_bahan', '  '), 'Beli bahan');
assert.equal(cashReason('out', 'lainnya', ''), '');
assert.equal(cashReason('in', '', ' modal '), 'modal');
console.log('shift summary ok');
