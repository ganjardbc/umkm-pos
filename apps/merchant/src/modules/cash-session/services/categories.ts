// Matches MANUAL_CASH_CATEGORIES of the API.
export const MANUAL_CATEGORIES = {
  in: [
    { label: 'Modal tambahan', value: 'modal_masuk' },
    { label: 'Pendapatan lain', value: 'pendapatan_lain' },
  ],
  out: [
    { label: 'Belanja stok', value: 'belanja_stok' },
    { label: 'Belanja bahan baku', value: 'belanja_bahan' },
    { label: 'Biaya operasional', value: 'operasional' },
    { label: 'Setor ke Rekening', value: 'pindah_dana' },
    { label: 'Ambil untuk Pribadi', value: 'ambil_pribadi' },
    { label: 'Lainnya', value: 'lainnya' },
  ],
};

const LABELS: Record<string, string> = {
  ...Object.fromEntries([...MANUAL_CATEGORIES.in, ...MANUAL_CATEGORIES.out].map((c) => [c.value, c.label])),
  pindah_dana: 'Pindah dana',
  refund: 'Pengembalian uang',
};

export const categoryLabel = (category: string): string => LABELS[category] || category;
