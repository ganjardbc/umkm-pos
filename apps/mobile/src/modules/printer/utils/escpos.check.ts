// Run: pnpm --filter @umkm-pos/mobile check
import assert from 'node:assert/strict';
import { testReceipt } from './escpos.ts';
import { receiptBytes, receiptText } from '../../transaction/utils/receipt.ts';

const bytes = testReceipt('16/12/2026 Café ☕');
const text = String.fromCharCode(...bytes);

assert.deepEqual(bytes.slice(0, 2), [0x1b, 0x40], 'starts with printer reset');
assert.deepEqual(bytes.slice(-3), [0x1b, 0x64, 4], 'ends with paper feed');
assert.ok(text.includes('Tanggal: 16/12/2026 Cafe \n'), 'accents stripped, non-ASCII dropped');
assert.ok(text.includes('-'.repeat(32) + '\n'), 'rule matches 58mm width');
assert.ok(bytes.every((b) => b >= 0 && b <= 255));
const sale = {
  id: 'abcdef12-0000',
  created_at: '2026-12-16T10:00:00.000Z',
  payment_method: 'cash',
  total_amount: '54900.00',
  discount_amount: '6100.00',
  cash_received: '60000',
  change_amount: '5100',
  is_offline: true,
  transaction_items: [
    { product_name_snapshot: 'Kopi', options_snapshot: [{ name: 'Large' }], price_snapshot: '23000', qty: 2, subtotal: '46000' },
  ],
};
const header = { outlet: 'Kedai', cashier: 'Budi' };
const printed = String.fromCharCode(...receiptBytes(sale, header));
for (const part of ['Kedai', 'No: ABCDEF12', '  + Large', 'Rp61.000', '-Rp6.100', 'Rp54.900', 'Rp5.100', 'OFFLINE']) {
  assert.ok(printed.includes(part), part);
  assert.ok(receiptText(sale, header).includes(part), part);
}
assert.ok(printed.split('\n').every((l) => l.replace(/\x1b..|\x1d../g, '').replace(/[^\x20-\x7e]/g, '').length <= 33), 'fits 58mm paper');
assert.ok(!receiptText({ ...sale, is_offline: false }, header).includes('Mode'));
console.log('escpos ok');
