import type { IconName } from '../../../components/Icon';
import type { CustomCategory, Direction } from '../../cash-session/helpers/categories.ts';

type Choice = { value: string; label: string };

/** Mirrors the web's Kas & Rekening. Transfers (`pindah_dana`) have their own tab. */
export const CATEGORIES: Record<Direction, Choice[]> = {
  in: [
    { value: 'modal_masuk', label: 'Modal dari pemilik' },
    { value: 'pendapatan_lain', label: 'Pendapatan lain' },
  ],
  out: [
    { value: 'belanja_stok', label: 'Belanja stok' },
    { value: 'belanja_bahan', label: 'Belanja bahan baku' },
    { value: 'gaji', label: 'Gaji' },
    { value: 'sewa', label: 'Sewa' },
    { value: 'listrik_air', label: 'Listrik & air' },
    { value: 'operasional', label: 'Biaya operasional' },
    { value: 'ambil_pribadi', label: 'Diambil pemilik' },
    { value: 'lainnya', label: 'Lainnya' },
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

export const categoryLabel = (category: string) => LABELS[category] ?? category;

export const WALLET_TYPES: { id: 'cash' | 'bank' | 'ewallet'; label: string; icon: IconName }[] = [
  { id: 'cash', label: 'Tunai (laci)', icon: 'wallet' },
  { id: 'bank', label: 'Rekening bank', icon: 'bank' },
  { id: 'ewallet', label: 'E-wallet', icon: 'mobile' },
];

export const walletType = (type: string) => WALLET_TYPES.find((t) => t.id === type) ?? WALLET_TYPES[0];

/** Where a custom category belongs; `id` is the built-in category that decides its effect. */
export const CATEGORY_GROUPS: Record<Direction, { id: string; label: string }[]> = {
  in: [
    { id: 'pendapatan_lain', label: 'Pemasukan usaha' },
    { id: 'modal_masuk', label: 'Modal dari pemilik' },
  ],
  out: [
    { id: 'operasional', label: 'Biaya usaha' },
    { id: 'belanja_stok', label: 'Belanja barang dagangan' },
    { id: 'belanja_bahan', label: 'Belanja bahan baku' },
    { id: 'ambil_pribadi', label: 'Diambil pemilik' },
  ],
};

const EXPENSES = ['gaji', 'sewa', 'listrik_air', 'lainnya'];
export const groupOf = (base: string) => (EXPENSES.includes(base) ? 'operasional' : base);

/** The API refuses the rest: sales are cancelled, drawer differences are recounted. */
export const canReverse = (entry: { category: string; reverses_entry_id: string | null; is_reversed: boolean }) =>
  !entry.reverses_entry_id && !entry.is_reversed && !['penjualan', 'refund', 'selisih_kas'].includes(entry.category);

/** Undefined means "now"; an earlier day is sent as its noon. A cash drawer cannot be backdated. */
export const occurredAt = (date: Date, cash: boolean, now = new Date()) =>
  cash || date.toDateString() === now.toDateString()
    ? undefined
    : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).toISOString();

export type { CustomCategory, Direction };
