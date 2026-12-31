import assert from 'node:assert/strict';
import { rupiah } from '../../../helpers/format.ts';
import * as cart from './cart.ts';

const size: cart.OptionGroup = {
  id: 'g1', name: 'Ukuran', is_required: true, allow_multiple: false,
  product_options: [{ id: 'small', name: 'Small', price_delta: '0' }, { id: 'large', name: 'Large', price_delta: '5000' }],
};
const extra: cart.OptionGroup = {
  id: 'g2', name: 'Tambahan', is_required: false, allow_multiple: true,
  product_options: [{ id: 'shot', name: 'Shot', price_delta: 3000 }, { id: 'milk', name: 'Susu', price_delta: 2000 }],
};
const coffee: cart.Product = { id: 'p1', name: 'Kopi', price: '15000', stock_qty: 3 };

const choices = cart.defaultChoices([size, extra]);
assert.deepEqual(choices, { g1: ['small'], g2: [] });
assert.ok(cart.choicesComplete([size, extra], choices));
assert.ok(!cart.choicesComplete([size], { g1: [] }));
assert.deepEqual(cart.toggleChoice(size, ['small'], 'small'), ['small'], 'required single choice stays');
assert.deepEqual(cart.toggleChoice(size, ['small'], 'large'), ['large']);
assert.deepEqual(cart.toggleChoice(extra, ['shot'], 'milk'), ['shot', 'milk']);

const large = cart.chosenOptions([size, extra], { g1: ['large'], g2: ['shot'] });
let lines = cart.addLine([], coffee, large);
lines = cart.addLine(lines, coffee, [...large].reverse());
assert.equal(lines.length, 1, 'option order does not make a new line');
assert.equal(lines[0].unitPrice, 23000);
lines = cart.addLine(lines, coffee);
assert.equal(lines.length, 2);
assert.equal(cart.addLine(lines, coffee), lines, 'stock is shared across lines of a product');
assert.equal(cart.setQty(lines, lines[0].key, 3), lines);
assert.equal(cart.setQty(lines, lines[1].key, 0).length, 1);

assert.deepEqual(cart.totals(lines, null), { subtotal: 61000, discount: 0, total: 61000 });
assert.equal(cart.totals(lines, { type: 'percent', value: 10 }).total, 54900);
assert.equal(cart.totals(lines, { type: 'percent', value: 500 }).total, 0);
assert.equal(cart.totals(lines, { type: 'amount', value: 99999999 }).discount, 61000);

const base = { outletId: 'o', deviceId: 'd', clientRef: cart.uuid(), lines, isOffline: true, discount: { type: 'percent' as const, value: 10 } };
const cash = cart.checkoutPayload({ ...base, method: 'cash', cashReceived: 60000 });
assert.equal(cash.change_amount, 5100);
assert.equal(cash.is_offline, true);
assert.equal(cart.checkoutPayload({ ...base, isOffline: false, method: 'cash', cashReceived: 60000 }).is_offline, false);
assert.equal(cash.discount_value, 10);
assert.deepEqual(cash.items[0].option_ids, ['large', 'shot']);
const qris = cart.checkoutPayload({ ...base, discount: null, method: 'qris', cashReceived: 0 });
assert.equal(qris.cash_received, undefined);
assert.ok(!('discount_type' in qris));

assert.match(cart.uuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
assert.equal(rupiah('1377000.00'), 'Rp1.377.000');
assert.equal(rupiah(-1500.5), '-Rp1.500,50');
console.log('cart ok');

// Unpaid order: discount allowed, no cash and no drawer; table and customer travel with it.
const order = cart.checkoutPayload({
  outletId: 'o', deviceId: 'd', clientRef: 'r', method: 'pending', cashReceived: 0, isOffline: true,
  lines: [{ key: 'p', productId: 'p', name: 'Kopi', unitPrice: 10000, qty: 2, stock: 5, options: [] }],
  discount: { type: 'amount', value: 1000 }, tableId: 't', customerId: 'c', walletId: 'w',
});
assert.equal(order.pay_now, false);
assert.equal(order.is_offline, true);
assert.deepEqual([order.discount_type, order.discount_value], ['amount', 1000]);
assert.equal('cash_wallet_id' in order, false);
assert.equal('shift_id' in order, false);
// A paid order names this device's drawer, whatever the method; a retry resends this same object.
const drawerSale = cart.checkoutPayload({ ...base, method: 'qris', cashReceived: 0, walletId: 'w' });
assert.equal(drawerSale.cash_wallet_id, 'w');
assert.equal('shift_id' in drawerSale, false);
assert.equal('cash_wallet_id' in cash, false);
assert.equal(order.cash_received, undefined);
assert.deepEqual([order.table_id, order.customer_id], ['t', 'c']);

// Item notes travel trimmed, blank ones are left out, and picture and category come from the product.
const noted = cart.addLine([], { ...coffee, thumbnail: 'u', product_categories: { name: 'Minuman' } });
assert.deepEqual([noted[0].thumbnail, noted[0].category], ['u', 'Minuman']);
assert.equal(cart.itemsPayload(cart.setNote(noted, 'p1', ' tanpa gula '))[0].customer_note, 'tanpa gula');
assert.equal(cart.itemsPayload(cart.setNote(noted, 'p1', '  '))[0].customer_note, undefined);

// Sold out wins over low, also when no minimum is set.
assert.equal(cart.stockTag(0, 5)?.label, 'Habis');
assert.equal(cart.stockTag(0)?.label, 'Habis');
assert.equal(cart.stockTag(5, 5)?.label, 'Stok Menipis');
assert.equal(cart.stockTag(6, 5), null);
