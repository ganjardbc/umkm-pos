export const PAYMENT_METHODS = ['cash', 'qris', 'e-wallet', 'debit'] as const;

export const WALLET_TYPES = ['cash', 'bank', 'ewallet'] as const;

export type EntryDirection = 'in' | 'out';

/** Which way each category may move money, and whether it counts toward profit. */
export const ENTRY_CATEGORIES = {
  penjualan: { directions: ['in'], affectsProfit: true },
  pendapatan_lain: { directions: ['in'], affectsProfit: true },
  refund: { directions: ['out'], affectsProfit: true },
  gaji: { directions: ['out'], affectsProfit: true },
  sewa: { directions: ['out'], affectsProfit: true },
  listrik_air: { directions: ['out'], affectsProfit: true },
  operasional: { directions: ['out'], affectsProfit: true },
  lainnya: { directions: ['out'], affectsProfit: true },
  // Becomes a cost only when the goods are sold (products.cost).
  belanja_stok: { directions: ['out'], affectsProfit: false },
  // Ingredients have no stock of their own, so they cost when they are paid.
  belanja_bahan: { directions: ['out'], affectsProfit: true },
  pindah_dana: { directions: ['in', 'out'], affectsProfit: false },
  modal_masuk: { directions: ['in'], affectsProfit: false },
  ambil_pribadi: { directions: ['out'], affectsProfit: false },
  saldo_awal: { directions: ['in', 'out'], affectsProfit: false },
  penyesuaian_saldo: { directions: ['in', 'out'], affectsProfit: false },
  selisih_kas: { directions: ['in', 'out'], affectsProfit: true },
} as const satisfies Record<
  string,
  { directions: readonly EntryDirection[]; affectsProfit: boolean }
>;

export type EntryCategory = keyof typeof ENTRY_CATEGORIES;

/** What a person may record by hand on a drawer, per direction. */
export const MANUAL_CASH_CATEGORIES = {
  in: ['modal_masuk', 'pendapatan_lain'],
  out: [
    'belanja_stok',
    'belanja_bahan',
    'operasional',
    'ambil_pribadi',
    'pindah_dana',
    'lainnya',
  ],
} as const satisfies Record<EntryDirection, readonly EntryCategory[]>;

/** What an owner or manager may record on any wallet from "Kas & Rekening". */
export const WALLET_CATEGORIES = {
  in: ['modal_masuk', 'pendapatan_lain'],
  out: [
    'gaji',
    'sewa',
    'listrik_air',
    'operasional',
    'lainnya',
    'belanja_stok',
    'belanja_bahan',
    'ambil_pribadi',
    'pindah_dana',
  ],
} as const satisfies Record<EntryDirection, readonly EntryCategory[]>;

/** Money leaving a drawer that does not use up the daily cash-out limit. */
export const LIMIT_EXEMPT_CATEGORIES: EntryCategory[] = [
  'refund',
  'selisih_kas',
  'saldo_awal',
  'penyesuaian_saldo',
];
