import assert from 'node:assert';

import { imageProblem } from './image.ts';

assert.equal(imageProblem('image/jpeg', 1000), '');
assert.equal(imageProblem('image/png'), '');
assert.ok(imageProblem('image/heic', 1000));
assert.ok(imageProblem(undefined, 1000));
assert.ok(imageProblem('image/webp', 5 * 1024 * 1024 + 1));
console.log('image ok');
