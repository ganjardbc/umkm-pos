// Run: pnpm --filter @umkm-pos/mobile check
import assert from 'node:assert/strict';
import { testReceipt } from './escpos.ts';

const bytes = testReceipt('16/12/2026 Café ☕');
const text = String.fromCharCode(...bytes);

assert.deepEqual(bytes.slice(0, 2), [0x1b, 0x40], 'starts with printer reset');
assert.deepEqual(bytes.slice(-3), [0x1b, 0x64, 4], 'ends with paper feed');
assert.ok(text.includes('Tanggal: 16/12/2026 Cafe \n'), 'accents stripped, non-ASCII dropped');
assert.ok(text.includes('-'.repeat(32) + '\n'), 'rule matches 58mm width');
assert.ok(bytes.every((b) => b >= 0 && b <= 255));
console.log('escpos ok');
