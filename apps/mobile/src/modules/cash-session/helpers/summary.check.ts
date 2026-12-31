import assert from 'node:assert/strict';

import { categoryOptions, categoryPayload, isTransfer, type CustomCategory } from './categories.ts';
import { drawerState, type Active, type Drawer, type Session } from './drawer.ts';
import { closeSummary, differenceDisplay, differenceLabel, differenceSeverity, duration, isOverdue, matchesHistory } from './summary.ts';

const rows = Object.fromEntries(
  closeSummary({ opening_cash: '100000', closing_cash: '150000', expected_cash: '155000', cash_difference: '-5000', total_cash_in: 20000, total_cash_out: 10000 }),
);
assert.equal(rows['Penjualan Tunai'], 'Rp45.000');
assert.equal(rows['Selisih'], '-Rp5.000');
assert.equal(Object.fromEntries(closeSummary({ opening_cash: 0, closing_cash: null, expected_cash: null, cash_difference: null }))['Selisih'], '-');
assert.equal(differenceSeverity('0'), 'success');
assert.equal(differenceSeverity('-5000'), 'warn');
assert.equal(differenceSeverity(6000), 'danger');
assert.equal(differenceSeverity(null), null);
assert.equal(duration('2026-01-01T00:00:00Z', Date.parse('2026-01-01T01:05:00Z')), '1 jam 5 menit');
const old = { opened_at: new Date(2026, 0, 3, 8).toISOString(), cash_difference: '0' };
const any = { from: null, to: null };
assert.equal(matchesHistory(old, any, false), true);
assert.equal(matchesHistory(old, { from: new Date(2026, 0, 3, 23), to: null }, false), true);
assert.equal(matchesHistory(old, { from: new Date(2026, 0, 4), to: null }, false), false);
assert.equal(matchesHistory(old, { from: null, to: new Date(2026, 0, 3) }, false), true);
assert.equal(matchesHistory(old, { from: null, to: new Date(2026, 0, 2) }, false), false);
assert.equal(matchesHistory(old, any, true), false);
assert.equal(isOverdue('2026-01-01T00:00:00Z', Date.parse('2026-01-01T11:59:00Z')), false);
assert.equal(isOverdue('2026-01-01T00:00:00Z', Date.parse('2026-01-01T12:00:00Z')), true);
assert.equal(differenceLabel('-500'), 'Selisih Kurang');
assert.equal(differenceDisplay(0), 'Rp0');
assert.equal(differenceDisplay(null), '-');

const drawer = (id: string): Drawer => ({ id, name: id, is_open: false, opened_by_name: null });
const open = { id: 's' } as Session;
const active = (drawers: Drawer[], session: Session | null, required = true): Active => ({
  cash_session_required: required,
  drawers,
  session,
  suggested_opening_cash: 1000,
  previous_uncounted: false,
});
// One drawer is this device's without asking.
assert.equal(drawerState(active([drawer('a')], open), '').drawerId, 'a');
assert.equal(drawerState(active([drawer('a')], open), '').canSell, true);
assert.equal(drawerState(active([drawer('a')], null), '').canSell, false);
// Two drawers and no pick: the main drawer's session must not count as this device's.
const unpicked = drawerState(active([drawer('a'), drawer('b')], open), '');
assert.equal(unpicked.needsDrawer, true);
assert.equal(unpicked.session, null);
assert.equal(unpicked.suggested, null);
assert.equal(unpicked.canSell, false);
assert.equal(drawerState(active([drawer('a'), drawer('b')], open), 'b').drawerId, 'b');
assert.equal(drawerState(active([drawer('a'), drawer('b')], open), 'gone').needsDrawer, true);
assert.equal(drawerState(active([drawer('a')], null, false), '').canSell, true);
assert.equal(drawerState(active([drawer('a'), drawer('b')], null, false), '').canSell, false);

const custom: CustomCategory[] = [
  { id: 'c1', name: 'Bank BCA', direction: 'out', base_category: 'pindah_dana', is_active: true },
  { id: 'c2', name: 'Lama', direction: 'out', base_category: 'operasional', is_active: false },
];
assert.ok(categoryOptions(custom, 'out').some((o) => o.id === 'c1'));
assert.ok(!categoryOptions(custom, 'out').some((o) => o.id === 'c2'));
assert.ok(!categoryOptions(custom, 'in').some((o) => o.id === 'c1'));
assert.deepEqual(categoryPayload('c1', custom), { category_id: 'c1' });
assert.deepEqual(categoryPayload('operasional', custom), { category: 'operasional' });
assert.equal(isTransfer('c1', custom), true);
assert.equal(isTransfer('pindah_dana', custom), true);
assert.equal(isTransfer('lainnya', custom), false);
console.log('cash session ok');
