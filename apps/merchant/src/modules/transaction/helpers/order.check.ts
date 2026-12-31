import assert from 'node:assert/strict';
import {
  formatTransactionCode,
  getOrderSourceLabel,
  getPaymentMethodLabel,
  nextOrderStatus,
  orderStatusSeverity,
  orderStepIndex,
} from './order.ts';

assert.equal(getPaymentMethodLabel('pending'), 'Belum dibayar');
assert.equal(getPaymentMethodLabel('cash'), 'Tunai');
assert.equal(getPaymentMethodLabel('qris'), 'QRIS');
assert.equal(getPaymentMethodLabel(null), 'Belum dibayar');

assert.equal(getOrderSourceLabel('customer_catalog'), 'QR Menu');
assert.equal(getOrderSourceLabel('pos'), 'POS');
assert.equal(getOrderSourceLabel(undefined), 'POS');

assert.equal(formatTransactionCode({ id: 'abcdef12-3456', transaction_code: 'TRX-001' }), 'TRX-001');
assert.equal(formatTransactionCode({ id: 'abcdef12-3456' }), '#ABCDEF12');
assert.equal(formatTransactionCode(null), '-');

assert.deepEqual(nextOrderStatus({ order_status: 'menunggu_konfirmasi' }), { status: 'diterima', label: 'Terima' });
assert.deepEqual(nextOrderStatus({ order_status: 'diterima' }), { status: 'diproses', label: 'Proses' });
assert.deepEqual(nextOrderStatus({ order_status: 'diproses' }), { status: 'sampai', label: 'Sampai' });
assert.deepEqual(nextOrderStatus({ order_status: 'sampai' }), { status: 'selesai', label: 'Selesai' });
assert.equal(nextOrderStatus({ order_status: 'selesai' }), null);

const untracked = { outlets: { order_tracking_enabled: false } };
assert.equal(nextOrderStatus({ ...untracked, order_status: 'menunggu_konfirmasi' })?.label, 'Terima');
assert.equal(nextOrderStatus({ ...untracked, order_status: 'diterima', payment_method: 'pending' }), null);
assert.equal(nextOrderStatus({ ...untracked, order_status: 'diproses', payment_method: 'cash' })?.status, 'selesai');
assert.equal(nextOrderStatus({ order_status: 'diterima', is_cancelled: true }), null);

assert.equal(orderStepIndex('menunggu_konfirmasi'), 0);
assert.equal(orderStepIndex('selesai'), 4);
assert.equal(orderStepIndex('unknown'), -1);

assert.equal(orderStatusSeverity({ is_cancelled: true, order_status: 'selesai' }), 'danger');
assert.equal(orderStatusSeverity({ order_status: 'selesai', payment_method: 'cash' }), 'success');
assert.equal(orderStatusSeverity({ order_status: 'diterima', payment_method: 'pending' }), 'warn');
assert.equal(orderStatusSeverity({ order_status: 'diproses', payment_method: 'qris' }), 'info');

console.log('merchant order ok');
