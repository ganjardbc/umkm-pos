export type Direction = 'in' | 'out';
export type CustomCategory = { id: string; name: string; direction: Direction; base_category: string; is_active: boolean };

/** What the drawer may record, as on the web's Kas Laci. */
export const MANUAL_CATEGORIES: Record<Direction, { value: string; label: string }[]> = {
  in: [
    { value: 'modal_masuk', label: 'Modal tambahan' },
    { value: 'pendapatan_lain', label: 'Pendapatan lain' },
  ],
  out: [
    { value: 'belanja_stok', label: 'Belanja stok' },
    { value: 'belanja_bahan', label: 'Belanja bahan baku' },
    { value: 'operasional', label: 'Biaya operasional' },
    { value: 'pindah_dana', label: 'Setor ke Rekening' },
    { value: 'ambil_pribadi', label: 'Ambil untuk Pribadi' },
    { value: 'lainnya', label: 'Lainnya' },
  ],
};

const CATEGORY_HINTS: Record<string, string> = {
  belanja_stok: 'Untuk barang yang dijual lagi. Menjadi biaya saat barangnya terjual.',
  belanja_bahan: 'Untuk bahan yang diolah, misalnya kopi atau tepung. Langsung menjadi biaya, tanpa mengubah stok.',
};

const LABELS: Record<string, string> = {
  ...Object.fromEntries([...MANUAL_CATEGORIES.in, ...MANUAL_CATEGORIES.out].map((c) => [c.value, c.label])),
  pindah_dana: 'Pindah dana',
  penjualan: 'Penjualan',
  refund: 'Pengembalian uang',
  selisih_kas: 'Selisih kas',
  saldo_awal: 'Saldo awal',
  koreksi: 'Koreksi',
};

/** Explains a built-in category, or a custom one by the category it is built on. */
export const categoryHint = (value: string, custom: CustomCategory[] = []): string | undefined =>
  CATEGORY_HINTS[custom.find((c) => c.id === value)?.base_category ?? value];

export const categoryLabel = (category: string) => LABELS[category] ?? category.replace(/_/g, ' ');

/** Built-in choices plus the merchant's active ones built on them; a custom one is chosen by id. */
export function categoryOptions(custom: CustomCategory[], direction: Direction, choices = MANUAL_CATEGORIES) {
  const builtIn = choices[direction];
  return [
    ...builtIn.map((c) => ({ id: c.value, label: c.label })),
    ...custom
      .filter((c) => c.is_active && c.direction === direction && builtIn.some((b) => b.value === c.base_category))
      .map((c) => ({ id: c.id, label: c.name })),
  ];
}

export function categoryPayload(value: string, custom: CustomCategory[]) {
  return custom.some((c) => c.id === value) ? { category_id: value } : { category: value };
}

export const isTransfer = (value: string, custom: CustomCategory[]) =>
  (custom.find((c) => c.id === value)?.base_category ?? value) === 'pindah_dana';
