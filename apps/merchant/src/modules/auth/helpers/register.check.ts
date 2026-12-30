import assert from 'node:assert/strict';
import {
  buildRegisterPayload,
  generateSlug,
  mapRegisterApiError,
  validateMerchantStep,
  validateOutletStep,
  validateUserStep,
} from './register.ts';

assert.equal(generateSlug('  Kopi Kenangan #1!  '), 'kopi-kenangan-1');
assert.equal(generateSlug('Toko_Baru---A'), 'tokobaru-a');
assert.equal(generateSlug('   '), '');

assert.deepEqual(validateUserStep({ name: '', email: '', password: '123' }), {
  name: 'Nama lengkap wajib diisi.',
  email: 'Email wajib diisi.',
  password: 'Kata sandi minimal 6 karakter.',
});
assert.deepEqual(validateUserStep({ name: 'Budi', email: 'bukan-email', password: 'secret' }), {
  email: 'Masukkan alamat email yang valid.',
});
assert.deepEqual(validateUserStep({ name: 'Budi', email: 'budi@example.com', password: 'secret' }), {});

assert.deepEqual(validateMerchantStep({ merchantName: '', merchantSlug: '' }), {
  merchantName: 'Nama toko wajib diisi.',
  merchantSlug: 'Nama toko harus berisi huruf atau angka.',
});
assert.deepEqual(validateMerchantStep({ merchantName: 'Toko Saya', merchantSlug: 'toko-saya' }), {});

assert.deepEqual(validateOutletStep({ outletName: '', outletSlug: '' }), {
  outletName: 'Nama outlet wajib diisi.',
  outletSlug: 'Nama outlet harus berisi huruf atau angka.',
});
assert.deepEqual(validateOutletStep({ outletName: 'Cabang Utama', outletSlug: 'cabang-utama' }), {});

assert.deepEqual(
  buildRegisterPayload({
    name: ' Budi ',
    email: ' budi@example.com ',
    password: 'secret',
    merchantName: ' Toko Saya ',
    merchantSlug: 'toko-saya',
    merchantPhone: ' ',
    merchantAddress: 'Jl. Merdeka',
    outletName: ' Cabang Utama ',
    outletSlug: 'cabang-utama',
    outletLocation: '',
  }),
  {
    name: 'Budi',
    email: 'budi@example.com',
    password: 'secret',
    merchant: { slug: 'toko-saya', name: 'Toko Saya', phone: undefined, address: 'Jl. Merdeka' },
    outlets: [{ slug: 'cabang-utama', name: 'Cabang Utama', location: undefined }],
  },
);

assert.deepEqual(mapRegisterApiError('Merchant slug already exists'), {
  kind: 'merchant_name',
  message: 'Nama toko ini sudah dipakai. Ubah sedikit namanya.',
});
assert.deepEqual(mapRegisterApiError('Email already registered'), {
  kind: 'submit',
  message: 'Email ini sudah terdaftar. Silakan masuk.',
});
assert.deepEqual(mapRegisterApiError(''), {
  kind: 'submit',
  message: 'Terjadi kesalahan saat mendaftar. Coba lagi.',
});

console.log('merchant register ok');
