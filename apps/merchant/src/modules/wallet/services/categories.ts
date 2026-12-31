// Matches WALLET_CATEGORIES of the API. Transfers (`pindah_dana`) have their own choice.
export const CATEGORIES = {
  in: [
    { label: 'Modal dari pemilik', value: 'modal_masuk' },
    { label: 'Pendapatan lain', value: 'pendapatan_lain' },
  ],
  out: [
    { label: 'Belanja stok', value: 'belanja_stok' },
    { label: 'Belanja bahan baku', value: 'belanja_bahan' },
    { label: 'Gaji', value: 'gaji' },
    { label: 'Sewa', value: 'sewa' },
    { label: 'Listrik & air', value: 'listrik_air' },
    { label: 'Biaya operasional', value: 'operasional' },
    { label: 'Diambil pemilik', value: 'ambil_pribadi' },
    { label: 'Lainnya', value: 'lainnya' },
  ],
};

const LABELS: Record<string, string> = {
  ...Object.fromEntries([...CATEGORIES.in, ...CATEGORIES.out].map((c) => [c.value, c.label])),
  penjualan: 'Penjualan',
  refund: 'Pengembalian uang',
  pindah_dana: 'Pindah dana',
  saldo_awal: 'Saldo awal',
  penyesuaian_saldo: 'Penyesuaian saldo',
  selisih_kas: 'Selisih kas',
};

export const categoryLabel = (category: string): string => LABELS[category] || category;

// The two are easily mixed up, and only one is a cost right away.
const HINTS: Record<string, string> = {
  belanja_stok: 'Untuk barang yang dijual lagi. Menjadi biaya saat barangnya terjual.',
  belanja_bahan: 'Untuk bahan yang diolah, misalnya kopi atau tepung. Langsung menjadi biaya, tanpa mengubah stok.',
};

/** Explains a built-in category, or a custom one by the group it belongs to. */
export const categoryHint = (value: string | null, custom: { id: string; base_category: string }[] = []) =>
  value ? HINTS[custom.find((c) => c.id === value)?.base_category ?? value] : undefined;

export const WALLET_TYPES = [
  { label: 'Tunai (laci)', value: 'cash' },
  { label: 'Rekening bank', value: 'bank' },
  { label: 'E-wallet', value: 'ewallet' },
];

export const WALLET_ICONS = { cash: 'pi pi-wallet', bank: 'pi pi-building-columns', ewallet: 'pi pi-mobile' };

// Where a custom category belongs; `value` is the built-in category that decides its effect.
export const CATEGORY_GROUPS = {
  in: [
    { label: 'Pemasukan usaha', value: 'pendapatan_lain' },
    { label: 'Modal dari pemilik', value: 'modal_masuk' },
  ],
  out: [
    { label: 'Biaya usaha', value: 'operasional' },
    { label: 'Belanja barang dagangan', value: 'belanja_stok' },
    { label: 'Belanja bahan baku', value: 'belanja_bahan' },
    { label: 'Diambil pemilik', value: 'ambil_pribadi' },
  ],
};

const EXPENSES = ['gaji', 'sewa', 'listrik_air', 'lainnya'];
export const groupOf = (base: string): string => (EXPENSES.includes(base) ? 'operasional' : base);

type Custom = { id: string; name: string; direction: 'in' | 'out'; base_category: string; is_active: boolean };

// Built-in choices plus the merchant's own; `allowed` limits which groups a screen can record.
export const categoryOptions = (
  builtIn: { label: string; value: string }[],
  custom: Custom[],
  direction: 'in' | 'out',
) => {
  const allowed = builtIn.map((c) => c.value);
  return [
    ...builtIn,
    ...custom
      .filter((c) => c.is_active && c.direction === direction && allowed.includes(c.base_category))
      .map((c) => ({ label: c.name, value: c.id })),
  ];
};

// A selected option is either a built-in code or the id of a custom category.
export const categoryPayload = (value: string, custom: Custom[]) =>
  custom.some((c) => c.id === value) ? { category_id: value } : { category: value };
