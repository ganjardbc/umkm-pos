// Ported from the web's purchase helper; keep both in step.
export interface CostBasis {
  cost: number;
  stock: number;
}

export interface DraftItem {
  product_id: string;
  name: string;
  qty: number | null;
  subtotal: number | null;
  basis: CostBasis | null;
}

export type PayMode = 'full' | 'partial' | 'credit';

export interface Draft {
  mode: PayMode;
  supplierId: string | null;
  items: Pick<DraftItem, 'name' | 'qty' | 'subtotal'>[];
  walletId: string | null;
  partialAmount: number | null;
  /** Spending already recorded that is counted as payment. */
  linked: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const unitCost = (item: Pick<DraftItem, 'qty' | 'subtotal'>): number | null =>
  item.qty && item.subtotal !== null ? round2(item.subtotal / item.qty) : null;

/** Same rule as averageCost of the API, which decides; this is only the preview. */
export const nextCost = (item: Pick<DraftItem, 'qty' | 'subtotal' | 'basis'>): number | null => {
  if (!item.basis || !item.qty || item.subtotal === null) return null;
  const { cost, stock } = item.basis;
  return stock > 0 && cost > 0
    ? round2((stock * cost + item.subtotal) / (stock + item.qty))
    : unitCost(item);
};

export const restOf = (total: number, linked: number): number => round2(total - linked);

export const totalOf = (items: Pick<DraftItem, 'subtotal'>[]): number =>
  round2(items.reduce((sum, item) => sum + (item.subtotal ?? 0), 0));

export type DraftErrors = Partial<Record<'items' | 'lines' | 'linked' | 'supplier' | 'wallet' | 'amount', string>>;

/** What still has to be filled in, per field; empty when the purchase can be saved. */
export const missing = (draft: Draft): DraftErrors => {
  const errors: DraftErrors = {};
  const total = totalOf(draft.items);
  const open = draft.items.find((item) => !item.qty || item.subtotal === null);
  if (!draft.items.length) errors.items = 'Tambahkan barang yang dibeli.';
  else if (open) errors.lines = `Isi jumlah dan harga ${open.name}.`;
  else if (total <= 0) errors.items = 'Total pembelian masih nol.';
  // Until every line is filled in the total says nothing about the payment.
  const known = !errors.items && !errors.lines;
  const rest = restOf(total, draft.linked);
  if (known && rest < 0) return { linked: 'Belanja yang dicentang melebihi total pembelian.' };
  if (draft.linked > 0 && (!known || rest === 0)) return errors;
  if (draft.mode !== 'full' && !draft.supplierId) errors.supplier = 'Pilih supplier untuk pembelian yang belum lunas.';
  if (draft.mode !== 'credit' && !draft.walletId) errors.wallet = 'Pilih sumber uangnya.';
  if (draft.mode === 'partial') {
    if (!draft.partialAmount) errors.amount = 'Isi jumlah yang dibayar.';
    else if (known && draft.partialAmount >= rest)
      errors.amount = 'Jumlah yang dibayar harus di bawah sisanya. Pilih Lunas bila dibayar semua.';
  }
  return errors;
};
