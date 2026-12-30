import assert from 'node:assert/strict';
import { optionError, parseAmount, slugify, toOptionGroups } from './form.ts';

assert.equal(slugify('Kopi Susu #1!'), 'kopi-susu-1');
assert.equal(slugify('Café_Latte'), 'cafe-latte');
assert.equal(slugify('!!!'), '');

const [group] = toOptionGroups([{ name: 'Ukuran', is_required: true, product_options: [{ name: 'Large', price_delta: '6000.00' }] }]);
assert.deepEqual(group, { name: 'Ukuran', is_required: true, allow_multiple: false, options: [{ name: 'Large', price_delta: 6000 }] });
assert.equal(optionError([group]), null);
assert.ok(optionError([{ ...group, name: ' ' }]));
assert.ok(optionError([{ ...group, options: [] }]));
assert.ok(optionError([{ ...group, options: [{ name: '', price_delta: 0 }] }]));
assert.equal(parseAmount(''), null);
assert.equal(parseAmount('0'), 0);
assert.equal(parseAmount('1500.5'), 1500.5);
console.log('product form ok');
