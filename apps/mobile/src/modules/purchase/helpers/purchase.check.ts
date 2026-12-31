import assert from 'node:assert/strict';
import { missing, nextCost, totalOf, unitCost, type Draft } from './purchase.ts';

const line = { name: 'Kopi', qty: 30, subtotal: 180000 };
assert.equal(unitCost({ qty: 48, subtotal: 120000 }), 2500);
assert.equal(nextCost({ ...line, basis: { cost: 5000, stock: 10 } }), 5750);
assert.equal(nextCost({ ...line, basis: { cost: 5000, stock: 0 } }), 6000);
assert.equal(nextCost({ ...line, basis: { cost: 0, stock: 10 } }), 6000);
assert.equal(nextCost({ ...line, qty: null, basis: { cost: 1, stock: 1 } }), null);
assert.equal(nextCost({ qty: 30, subtotal: 150000, basis: { cost: 5000, stock: 10 } }), 5000);
assert.equal(totalOf([{ subtotal: 0.1 }, { subtotal: 0.2 }, { subtotal: null }]), 0.3);

const draft: Draft = { mode: 'full', supplierId: null, items: [line], walletId: 'w', partialAmount: null, linked: 0 };
assert.deepEqual(missing(draft), {});
assert.match(missing({ ...draft, items: [] }).items!, /barang/);
assert.match(missing({ ...draft, items: [{ ...line, qty: null }] }).lines!, /Kopi/);
assert.match(missing({ ...draft, walletId: null }).wallet!, /sumber/);
assert.match(missing({ ...draft, mode: 'credit' }).supplier!, /supplier/);
assert.deepEqual(missing({ ...draft, mode: 'credit', supplierId: 's', walletId: null }), {});
assert.match(missing({ ...draft, mode: 'partial', supplierId: 's', partialAmount: 180000 }).amount!, /di bawah sisanya/);
assert.deepEqual(missing({ ...draft, mode: 'partial', supplierId: 's', partialAmount: 1 }), {});
assert.deepEqual(missing({ ...draft, mode: 'credit', walletId: null, linked: 180000 }), {});
assert.match(missing({ ...draft, linked: 180001 }).linked!, /melebihi/);
assert.match(missing({ ...draft, mode: 'credit', linked: 100000 }).supplier!, /supplier/);
assert.match(missing({ ...draft, mode: 'partial', supplierId: 's', linked: 100000, partialAmount: 80000 }).amount!, /sisanya/);
assert.deepEqual(Object.keys(missing({ ...draft, items: [], mode: 'partial', walletId: null })), ['items', 'supplier', 'wallet', 'amount']);

console.log('purchase checks passed');
