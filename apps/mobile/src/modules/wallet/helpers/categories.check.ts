import assert from 'node:assert/strict';

import { parseRupiah } from '../../../helpers/number.ts';
import { categoryOptions } from '../../cash-session/helpers/categories.ts';
import { canReverse, CATEGORIES, categoryLabel, groupOf, occurredAt } from './categories.ts';

const custom = [
  { id: 'c1', name: 'Bonus', direction: 'out' as const, base_category: 'gaji', is_active: true },
  { id: 'c2', name: 'Lama', direction: 'out' as const, base_category: 'gaji', is_active: false },
];
// A category built on "Gaji" belongs here, not in the drawer.
assert.ok(categoryOptions(custom, 'out', CATEGORIES).some((c) => c.id === 'c1'));
assert.ok(!categoryOptions(custom, 'out', CATEGORIES).some((c) => c.id === 'c2'));
assert.ok(!categoryOptions(custom, 'out').some((c) => c.id === 'c1'));

assert.equal(groupOf('sewa'), 'operasional');
assert.equal(groupOf('belanja_stok'), 'belanja_stok');
assert.equal(categoryLabel('penyesuaian_saldo'), 'Penyesuaian saldo');

const entry = { category: 'gaji', reverses_entry_id: null, is_reversed: false };
assert.ok(canReverse(entry));
assert.ok(!canReverse({ ...entry, is_reversed: true }));
assert.ok(!canReverse({ ...entry, reverses_entry_id: 'x' }));
assert.ok(!canReverse({ ...entry, category: 'penjualan' }));

const now = new Date(2027, 0, 5, 9);
assert.equal(occurredAt(new Date(2027, 0, 5), false, now), undefined);
assert.equal(occurredAt(new Date(2027, 0, 3), true, now), undefined);
assert.equal(occurredAt(new Date(2027, 0, 3), false, now), new Date(2027, 0, 3, 12).toISOString());

assert.equal(parseRupiah('Rp1.000'), 1000);
assert.equal(parseRupiah('Rp1.000,5'), 1000);
assert.equal(parseRupiah('Rp0'), 0);
assert.equal(parseRupiah('Rp'), null);

console.log('wallet checks passed');
