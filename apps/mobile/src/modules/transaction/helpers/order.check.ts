import assert from 'node:assert/strict';

import { canAddItems, canPay, canSubmitCancel, nextStatus } from './order.ts';

const held = { payment_method: 'pending', order_status: 'diterima' };
assert.equal(nextStatus(held)?.status, 'diproses');
assert.equal(nextStatus({ ...held, order_status: 'selesai' }), null);
assert.equal(nextStatus({ ...held, is_cancelled: true }), null);
assert.ok(canPay(held) && canAddItems(held));
assert.ok(canPay({ ...held, order_status: 'selesai' }));
assert.ok(!canAddItems({ ...held, order_status: 'selesai' }));
assert.ok(!canPay({ ...held, payment_method: 'cash' }));
assert.ok(!canPay({ ...held, is_cancelled: true }));
assert.ok(canSubmitCancel('salah input', '', false));
assert.ok(!canSubmitCancel('  a ', '', false));
assert.ok(!canSubmitCancel('salah input', '12345', true));
assert.ok(canSubmitCancel('salah input', '123456', true));
const untracked = { outlets: { order_tracking_enabled: false } };
assert.equal(nextStatus({ ...held, ...untracked, order_status: 'menunggu_konfirmasi' })?.label, 'Terima Pesanan');
assert.equal(nextStatus({ ...held, ...untracked }), null);
assert.equal(nextStatus({ ...held, ...untracked, payment_method: 'cash', order_status: 'diproses' })?.status, 'selesai');
assert.equal(nextStatus({ ...held, ...untracked, payment_method: 'cash', order_status: 'selesai' }), null);
assert.equal(nextStatus({ ...held, outlets: {} })?.status, 'diproses');
console.log('order ok');
