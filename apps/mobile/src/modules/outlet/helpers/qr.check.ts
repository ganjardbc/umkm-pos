import assert from 'node:assert/strict';

import { customerCatalogUrl, formatQrShareText } from './qr.ts';

assert.equal(customerCatalogUrl('out-1', 'https://pos.example.com/'), 'https://pos.example.com/menu/out-1');
assert.equal(customerCatalogUrl('out-1', 'https://pos.example.com///'), 'https://pos.example.com/menu/out-1');
assert.equal(customerCatalogUrl('out-1', ''), 'https://app.insell.id/menu/out-1');
assert.equal(customerCatalogUrl('out-1'), 'https://app.insell.id/menu/out-1');

assert.equal(
  formatQrShareText('Cabang Utama', 'https://app.insell.id/menu/out-1', '1234'),
  'Katalog Pelanggan - Cabang Utama\nLink: https://app.insell.id/menu/out-1\nKode Rahasia: 1234',
);
assert.equal(
  formatQrShareText('Cabang Utama', 'https://app.insell.id/menu/out-1', null),
  'Katalog Pelanggan - Cabang Utama\nLink: https://app.insell.id/menu/out-1',
);
console.log('outlet qr ok');
