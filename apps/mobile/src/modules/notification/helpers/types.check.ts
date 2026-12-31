import assert from 'node:assert/strict';

import { notificationTarget, notificationType, relativeTime } from './types.ts';

assert.equal(notificationType('nope').label, 'Umum');
assert.deepEqual(notificationTarget({ type: 'order_created', ref_type: 'transaction', ref_id: '1' }), { path: '/transaction/1', isDetail: true });
assert.deepEqual(notificationTarget({ type: 'inventory' }), { path: '/stock', isDetail: false });
assert.equal(notificationTarget({ type: 'system' }), null);

const now = Date.parse('2027-01-10T00:00:00Z');
const ago = (seconds: number) => relativeTime(new Date(now - seconds * 1000).toISOString(), now);
assert.equal(ago(-60), 'beberapa detik yang lalu');
assert.equal(ago(60), 'semenit yang lalu');
assert.equal(ago(5 * 60), '5 menit yang lalu');
assert.equal(ago(3600), 'sejam yang lalu');
assert.equal(ago(5 * 3600), '5 jam yang lalu');
assert.equal(ago(86400), 'sehari yang lalu');
assert.equal(ago(3 * 86400), '3 hari yang lalu');
assert.equal(ago(60 * 86400), '2 bulan yang lalu');
