import assert from 'node:assert/strict';
import * as cart from './cart.ts';

// Storage key scoping per user and outlet.
assert.equal(cart.cartStorageKey('u1', 'o1'), 'APP_CART:u1:o1');
assert.equal(cart.cartStorageKey('', 'o1'), null);
assert.equal(cart.cartStorageKey('u1', null), null);
assert.notEqual(cart.cartStorageKey('u1', 'o1'), cart.cartStorageKey('u1', 'o2'));
assert.notEqual(cart.cartStorageKey('u1', 'o1'), cart.cartStorageKey('u2', 'o1'));

// UUID v4 format.
assert.match(cart.uuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

const sampleItems: cart.CartItem[] = [
  {
    key: 'p1::opt-1',
    id: 'p1',
    name: 'Kopi Susu',
    price: '20000',
    quantity: 2,
    stock_qty: 10,
    thumbnail: null,
    category: 'Minuman',
    options: [{ option_id: 'opt-1', group_name: 'Ukuran', name: 'Large', price_delta: 5000 }],
    customer_note: '  less ice  ',
  },
  {
    key: 'p2',
    id: 'p2',
    name: 'Roti Bakar',
    price: '15000',
    quantity: 1,
    stock_qty: 5,
    thumbnail: null,
    category: 'Makanan',
    options: [],
    customer_note: '   ',
  },
];

// Paid cash checkout payload includes client_ref, cash fields, discount, and trimmed notes.
const clientRef = cart.uuid();
const cashPayload = cart.buildCheckoutPayload({
  outletId: 'outlet-1',
  paymentMethod: 'cash',
  isOffline: true,
  deviceId: 'dev-1',
  clientRef,
  tableId: 'table-1',
  customerId: 'cust-1',
  cashReceived: 60000,
  changeAmount: 10000,
  discountType: 'amount',
  discountValue: 5000,
  discountAmount: 5000,
  items: sampleItems,
});

assert.equal(cashPayload.client_ref, clientRef);
assert.equal(cashPayload.outlet_id, 'outlet-1');
assert.equal(cashPayload.is_offline, true);
assert.equal(cashPayload.cash_received, 60000);
assert.equal(cashPayload.change_amount, 10000);
assert.equal(cashPayload.discount_type, 'amount');
assert.equal(cashPayload.discount_value, 5000);
assert.equal('pay_now' in cashPayload, false);
assert.equal(cashPayload.items[0].customer_note, 'less ice');
assert.deepEqual(cashPayload.items[0].option_ids, ['opt-1']);
assert.equal(cashPayload.items[1].customer_note, undefined);
assert.equal(cashPayload.items[1].option_ids, undefined);

// Non-cash omits cash fields; held order sets pay_now: false, keeps the discount and omits cash.
const qrisPayload = cart.buildCheckoutPayload({
  outletId: 'outlet-1',
  paymentMethod: 'qris',
  isOffline: false,
  deviceId: 'dev-1',
  clientRef: 'ref-qris',
  cashWalletId: 'drawer-2',
  cashReceived: 0,
  changeAmount: 0,
  items: sampleItems,
});
// Every paid sale names its drawer; an unpaid order gets one when it is paid.
assert.equal(qrisPayload.cash_wallet_id, 'drawer-2');
assert.equal(qrisPayload.cash_received, undefined);
assert.equal(qrisPayload.change_amount, undefined);
assert.equal(qrisPayload.is_offline, false);
assert.equal('discount_type' in qrisPayload, false);

const heldPayload = cart.buildCheckoutPayload({
  outletId: 'outlet-1',
  paymentMethod: 'pending',
  isOffline: true,
  deviceId: 'dev-1',
  clientRef: 'ref-held',
  cashWalletId: 'drawer-2',
  discountType: 'percent',
  discountValue: 10,
  discountAmount: 5500,
  items: sampleItems,
});
assert.equal(heldPayload.pay_now, false);
assert.equal(heldPayload.cash_wallet_id, undefined);
assert.equal(heldPayload.is_offline, true);
assert.equal(heldPayload.discount_type, 'percent');
assert.equal(heldPayload.discount_value, 10);
assert.equal(heldPayload.cash_received, undefined);

// Retry reuses the exact pending payload and client_ref without calling buildFresh.
let builtFresh = false;
const retried = cart.resolveCheckoutPayload(cashPayload, () => {
  builtFresh = true;
  return qrisPayload;
});
assert.equal(retried, cashPayload);
assert.equal(retried.client_ref, clientRef);
assert.equal(builtFresh, false);

const fresh = cart.resolveCheckoutPayload(null, () => {
  builtFresh = true;
  return qrisPayload;
});
assert.equal(fresh, qrisPayload);
assert.equal(builtFresh, true);

// Only 4xx clears pending checkout; network failures (undefined) and 5xx keep it pending.
assert.equal(cart.isCheckoutRejected(400), true);
assert.equal(cart.isCheckoutRejected(409), true);
assert.equal(cart.isCheckoutRejected(422), true);
assert.equal(cart.isCheckoutRejected(500), false);
assert.equal(cart.isCheckoutRejected(503), false);
assert.equal(cart.isCheckoutRejected(undefined), false);
assert.equal(cart.isCheckoutRejected(null), false);

// Persistence parsing handles valid data, null, and corrupt JSON.
const serialized = JSON.stringify({ items: sampleItems, pendingCheckout: cashPayload });
const restored = cart.parseStoredCart(serialized);
assert.equal(restored.items.length, 2);
assert.equal(restored.pendingCheckout?.client_ref, clientRef);
assert.deepEqual(cart.parseStoredCart(null), { items: [], pendingCheckout: null });
assert.deepEqual(cart.parseStoredCart('{corrupt'), { items: [], pendingCheckout: null });

console.log('merchant cart ok');
