import assert from 'node:assert/strict';

import { checkArrival } from './arrival.ts';

const old = '2026-01-01T10:00:00.000Z';
const next = '2026-01-01T10:00:30.000Z';
const unread = (created_at: string) => ({ created_at, is_read: false });

// First poll only sets the baseline.
assert.deepEqual(checkArrival(null, unread(old)), { seen: old, arrived: false });
assert.deepEqual(checkArrival(old, unread(next)), { seen: next, arrived: true });
assert.equal(checkArrival(next, unread(next)).arrived, false);
assert.equal(checkArrival(old, { created_at: next, is_read: true }).arrived, false);
// The very first notification of an outlet counts.
assert.equal(checkArrival(checkArrival(null, undefined).seen, unread(old)).arrived, true);

console.log('arrival ok');
