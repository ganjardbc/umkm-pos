import type { PurchaseRow } from './api.ts';

const TAGS = {
  paid: { value: 'Lunas', severity: 'success' },
  partial: { value: 'Dibayar sebagian', severity: 'warn' },
  unpaid: { value: 'Belum dibayar', severity: 'warn' },
  cancelled: { value: 'Dibatalkan', severity: 'secondary' },
};

export const statusTag = (purchase: Pick<PurchaseRow, 'status' | 'is_overdue'>) =>
  purchase.is_overdue ? { value: 'Lewat jatuh tempo', severity: 'danger' } : TAGS[purchase.status];
