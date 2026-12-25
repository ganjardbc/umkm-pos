// Reasons and labels mirror the web's AdjustStockModal; the API rejects a reason that does not match the direction.
export type Direction = 'increase' | 'decrease';

export const REASONS = {
  increase: [
    { value: 'restock', label: 'Restock' },
    { value: 'correction_plus', label: 'Koreksi (+)' },
    { value: 'opname_adjustment', label: 'Penyesuaian Stok Opname' },
  ],
  decrease: [
    { value: 'damage', label: 'Rusak' },
    { value: 'expired', label: 'Kedaluwarsa' },
    { value: 'shrinkage', label: 'Hilang / Penyusutan' },
    { value: 'correction_minus', label: 'Koreksi (-)' },
    { value: 'opname_adjustment', label: 'Penyesuaian Stok Opname' },
  ],
};

export const changeQty = (direction: Direction, qty: number) => (direction === 'increase' ? qty : -qty);

/** Stock can never go below zero. */
export const canAdjust = (stock: number, direction: Direction, qty: number) =>
  Number.isInteger(qty) && qty > 0 && stock + changeQty(direction, qty) >= 0;
