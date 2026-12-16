import assert from 'node:assert/strict';

import { monthCells, pickDay } from './calendar.ts';

// February 2026 starts on a Sunday and has 28 days.
assert.equal(monthCells(2026, 1).length, 28);
// January 2026 starts on a Thursday.
assert.equal(monthCells(2026, 0).indexOf(null), 0);
assert.equal(monthCells(2026, 0)[4]?.getDate(), 1);

const a = new Date(2026, 0, 5);
const b = new Date(2026, 0, 9);
assert.deepEqual(pickDay({ from: null, to: null }, a), { from: a, to: null });
assert.deepEqual(pickDay({ from: a, to: null }, b), { from: a, to: b });
assert.deepEqual(pickDay({ from: b, to: null }, a), { from: a, to: null });
assert.deepEqual(pickDay({ from: a, to: b }, b), { from: b, to: null });
console.log('calendar ok');
