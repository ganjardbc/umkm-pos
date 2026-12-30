import assert from 'node:assert/strict';

import { parseProductBuffer, parseProductRecords, TEMPLATE_CSV, toNumber } from './import.ts';

assert.equal(toNumber('15.000'), 15000);
assert.equal(toNumber('Rp 15.000,50'), 15000.5);
assert.equal(toNumber('  '), undefined);
assert.equal(toNumber(25000), 25000);
assert.ok(Number.isNaN(toNumber('abc')));

const good = parseProductRecords([
  { Nama: 'Keripik Singkong', Harga: '15.000', Modal: '9000', Kategori: 'Makanan', Stok: '50', 'Stok Minimum': '5' },
  { Nama: '', Harga: '' }, // blank line skipped
]);
assert.equal(good.errors.length, 0);
assert.deepEqual(good.rows, [
  { name: 'Keripik Singkong', price: 15000, cost: 9000, category: 'Makanan', stock_qty: 50, min_stock: 5 },
]);

const bad = parseProductRecords([{ Nama: '', Harga: '-10', Stok: '1.5' }]);
assert.equal(bad.errors.length, 3);

const empty = parseProductRecords([]);
assert.equal(empty.errors.length, 1);

const buf = new TextEncoder().encode(TEMPLATE_CSV).buffer;
const fromCsv = parseProductBuffer(buf);
assert.equal(fromCsv.errors.length, 0);
assert.equal(fromCsv.rows.length, 1);
assert.equal(fromCsv.rows[0].name, 'Keripik Singkong');
assert.equal(fromCsv.rows[0].price, 15000);

console.log('product import ok');
