import assert from 'node:assert';

import { canAdjust, changeQty } from './adjust.ts';

assert.equal(changeQty('increase', 3), 3);
assert.equal(changeQty('decrease', 3), -3);
assert.ok(canAdjust(0, 'increase', 1));
assert.ok(canAdjust(3, 'decrease', 3));
assert.ok(!canAdjust(3, 'decrease', 4));
assert.ok(!canAdjust(3, 'increase', 0));
console.log('adjust ok');
