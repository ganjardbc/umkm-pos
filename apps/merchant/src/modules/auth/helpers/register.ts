export interface RegisterForm {
  name: string;
  email: string;
  password: string;
  merchantName: string;
  merchantSlug: string;
  merchantPhone: string;
  merchantAddress: string;
  outletName: string;
  outletSlug: string;
  outletLocation: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  merchant: {
    slug: string;
    name: string;
    phone?: string;
    address?: string;
  };
  outlets: [
    {
      slug: string;
      name: string;
      location?: string;
    },
  ];
}

const SLUG_PATTERN = /^[a-z0-9-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function validateUserStep(form: Pick<RegisterForm, 'name' | 'email' | 'password'>) {
  const errors: Partial<Record<'name' | 'email' | 'password', string>> = {};
  if (!form.name.trim()) errors.name = 'Nama lengkap wajib diisi.';
  const email = form.email.trim();
  if (!email) errors.email = 'Email wajib diisi.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Masukkan alamat email yang valid.';
  if (form.password.length < 6) errors.password = 'Kata sandi minimal 6 karakter.';
  return errors;
}

export function validateMerchantStep(form: Pick<RegisterForm, 'merchantName' | 'merchantSlug'>) {
  const errors: Partial<Record<'merchantName' | 'merchantSlug', string>> = {};
  if (!form.merchantName.trim()) errors.merchantName = 'Nama toko wajib diisi.';
  const slug = form.merchantSlug.trim();
  if (!slug) errors.merchantSlug = 'Nama toko harus berisi huruf atau angka.';
  else if (!SLUG_PATTERN.test(slug)) errors.merchantSlug = 'Nama toko harus berisi huruf atau angka.';
  return errors;
}

export function validateOutletStep(form: Pick<RegisterForm, 'outletName' | 'outletSlug'>) {
  const errors: Partial<Record<'outletName' | 'outletSlug', string>> = {};
  if (!form.outletName.trim()) errors.outletName = 'Nama outlet wajib diisi.';
  const slug = form.outletSlug.trim();
  if (!slug) errors.outletSlug = 'Nama outlet harus berisi huruf atau angka.';
  else if (!SLUG_PATTERN.test(slug)) errors.outletSlug = 'Nama outlet harus berisi huruf atau angka.';
  return errors;
}

export function buildRegisterPayload(form: RegisterForm): RegisterPayload {
  const opt = (value: string) => {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  };
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    password: form.password,
    merchant: {
      slug: form.merchantSlug.trim(),
      name: form.merchantName.trim(),
      phone: opt(form.merchantPhone),
      address: opt(form.merchantAddress),
    },
    outlets: [
      {
        slug: form.outletSlug.trim(),
        name: form.outletName.trim(),
        location: opt(form.outletLocation),
      },
    ],
  };
}

export type RegisterApiError =
  | { kind: 'merchant_name'; message: string }
  | { kind: 'submit'; message: string };

export function mapRegisterApiError(rawMessage?: string | null): RegisterApiError {
  const message = (rawMessage || '').trim();
  if (message === 'Merchant slug already exists') {
    return {
      kind: 'merchant_name',
      message: 'Nama toko ini sudah dipakai. Ubah sedikit namanya.',
    };
  }
  if (message === 'Email already registered') {
    return {
      kind: 'submit',
      message: 'Email ini sudah terdaftar. Silakan masuk.',
    };
  }
  return {
    kind: 'submit',
    message: message || 'Terjadi kesalahan saat mendaftar. Coba lagi.',
  };
}
