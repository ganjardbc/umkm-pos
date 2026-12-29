import assert from 'node:assert/strict';
import { opnameCounts } from './opname.ts';

const { counts, differing } = opnameCounts([
  { product_id: 'a', system: 5, counted: '5' },
  { product_id: 'b', system: 5, counted: '0' },
  { product_id: 'c', system: 5, counted: '' },
]);
// Zero is a count; empty is not.
assert.deepEqual(counts, [{ product_id: 'a', counted_qty: 5 }, { product_id: 'b', counted_qty: 0 }]);
assert.equal(differing, 1);
console.log('opname ok');
