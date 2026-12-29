import assert from 'node:assert';

import { passwordError, pinError } from './account.ts';

assert.equal(passwordError('lama', 'Rahasia12', 'Rahasia12'), '');
for (const weak of ['Rahas12', 'rahasia12', 'RAHASIA12', 'Rahasiaku']) {
  assert.match(passwordError('lama', weak, weak), /minimal 8/);
}
assert.match(passwordError('Rahasia12', 'Rahasia12', 'Rahasia12'), /berbeda/);
assert.match(passwordError('lama', 'Rahasia12', 'Rahasia13'), /tidak cocok/);

assert.equal(pinError('012345', '012345'), '');
for (const bad of ['12345', '1234567', '12345a']) assert.match(pinError(bad, bad), /6 digit/);
assert.match(pinError('123456', '123457'), /tidak cocok/);

console.log('account ok');
