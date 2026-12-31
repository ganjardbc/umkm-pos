import assert from 'node:assert';

import { outletBody, outletError, type OutletValues } from './form.ts';

const values: OutletValues = { name: ' Cabang ', location: ' Jalan ', guest_session_secret: '', is_active: true, cash_session_required: true, order_tracking_enabled: true, cash_out_daily_limit: null, auto_close_time: '' };

const created = outletBody(values, false);
assert.equal(created.name, 'Cabang');
assert.equal(outletBody({ ...values, order_tracking_enabled: false }, true).order_tracking_enabled, false);
assert.equal(created.cash_out_daily_limit, undefined);
assert.equal(created.auto_close_time, undefined);

const edited = outletBody(values, true);
assert.equal(edited.cash_out_daily_limit, null);
assert.equal(edited.auto_close_time, null);
assert.equal(edited.guest_session_secret, '');
assert.equal(outletBody({ ...values, cash_out_daily_limit: 0 }, true).cash_out_daily_limit, 0);

assert.equal(outletError(values), '');
assert.equal(outletError({ ...values, auto_close_time: '23:00' }), '');
assert.notEqual(outletError({ ...values, auto_close_time: '24:00' }), '');
console.log('outlet form ok');
