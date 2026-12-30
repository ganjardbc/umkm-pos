import assert from 'node:assert';

import { assignable, userError, type UserValues } from './form.ts';

const values: UserValues = { username: 'kasir_1', name: 'Kasir', email: 'k@toko.id', password: 'rahasia', is_active: true };

assert.equal(userError(values, false), '');
assert.notEqual(userError({ ...values, username: 'kasir satu' }, false), '');
assert.notEqual(userError({ ...values, email: 'k@toko' }, false), '');
assert.notEqual(userError({ ...values, password: '12345' }, false), '');
// Editing sends neither username nor password.
assert.equal(userError({ ...values, username: '', password: '' }, true), '');

assert.deepEqual(assignable([{ name: 'admin' }, { name: 'cashier' }]), [{ name: 'cashier' }]);
console.log('user form ok');
