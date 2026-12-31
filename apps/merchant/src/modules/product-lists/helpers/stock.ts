export const isLowStock = (product: any) =>
  Number(product?.min_stock) > 0 && Number(product?.stock_qty) <= Number(product?.min_stock);

export const ADJUST_REASONS = {
  restock: 'Restock',
  correction_plus: 'Koreksi (+)',
  opname_adjustment: 'Penyesuaian Stok Opname',
  damage: 'Rusak',
  expired: 'Kedaluwarsa',
  shrinkage: 'Hilang / Penyusutan',
  correction_minus: 'Koreksi (-)',
};

const MOVEMENT_REASONS: Record<string, string> = {
  ...ADJUST_REASONS,
  sale: 'Penjualan',
  sale_cancel: 'Penjualan dibatalkan',
  purchase: 'Pembelian',
  purchase_cancel: 'Pembelian dibatalkan',
};

export const movementReason = (reason?: string | null): string =>
  MOVEMENT_REASONS[reason ?? ''] || reason || 'Penyesuaian stok';
