// Matches WALLET_CATEGORIES of the API. Transfers (`pindah_dana`) have their own choice.
export const CATEGORIES = {
  in: [
    { label: 'Modal dari pemilik', value: 'modal_masuk' },
    { label: 'Pendapatan lain', value: 'pendapatan_lain' },
  ],
  out: [
    { label: 'Belanja stok', value: 'belanja_stok' },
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

export const WALLET_TYPES = [
  { label: 'Tunai (laci)', value: 'cash' },
  { label: 'Rekening bank', value: 'bank' },
  { label: 'E-wallet', value: 'ewallet' },
];

export const WALLET_ICONS = { cash: 'pi pi-wallet', bank: 'pi pi-building-columns', ewallet: 'pi pi-mobile' };
