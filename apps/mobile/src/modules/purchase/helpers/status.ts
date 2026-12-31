import type { PurchaseRow } from '../services/api';

const TAGS = {
  paid: { label: 'Lunas', severity: 'success' },
  partial: { label: 'Dibayar sebagian', severity: 'warn' },
  unpaid: { label: 'Belum dibayar', severity: 'warn' },
  cancelled: { label: 'Dibatalkan', severity: 'secondary' },
} as const;

export const statusTag = (purchase: Pick<PurchaseRow, 'status' | 'is_overdue'>) =>
  purchase.is_overdue ? ({ label: 'Lewat jatuh tempo', severity: 'danger' } as const) : TAGS[purchase.status];
