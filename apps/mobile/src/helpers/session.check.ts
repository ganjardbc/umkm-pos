import assert from 'node:assert/strict';
import { fromUserRole, isOlder, toOutlets } from './session.ts';

const entry = (id: string, role: string, ...codes: string[]) => ({
  outlet: { id, name: `Outlet ${id}` },
  role: { name: role, permissions: codes.map((code) => ({ code })) },
});

const [a, b, ...rest] = toOutlets([
  entry('a', 'cashier', 'transaction.create'),
  entry('b', 'owner', 'transaction.cancel'),
  entry('a', 'viewer', 'transaction.create', 'product.read'),
]);
assert.equal(rest.length, 0);
assert.equal(a.role, 'cashier, viewer');
assert.deepEqual(a.permissions, ['transaction.create', 'product.read']);
assert.ok(!a.permissions.includes('transaction.cancel'), 'permissions do not leak across outlets');
assert.deepEqual(b.permissions, ['transaction.cancel']);
assert.deepEqual(toOutlets([]), []);

const row = {
  outlets: { id: 'a', name: 'Outlet a' },
  roles: { name: 'cashier', role_permissions: [{ permissions: { code: 'transaction.create' } }] },
};
assert.deepEqual(toOutlets([fromUserRole(row)]), toOutlets([entry('a', 'cashier', 'transaction.create')]));

assert.ok(isOlder('1.0.0', '1.0.1'));
assert.ok(isOlder('1.9.0', '1.10.0'), 'numeric, not text, comparison');
assert.ok(!isOlder('1.0.0', '1.0.0'));
assert.ok(!isOlder('2.0', '1.9.9'));
console.log('session ok');
