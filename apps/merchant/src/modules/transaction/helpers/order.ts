export interface OrderLike {
  id?: string;
  transaction_code?: string | null;
  is_cancelled?: boolean;
  payment_method?: string | null;
  order_status?: string | null;
  order_source?: string | null;
  outlets?: { order_tracking_enabled?: boolean } | null;
}

export const ORDER_STEPS = [
  { status: 'menunggu_konfirmasi', label: 'Konfirmasi' },
  { status: 'diterima', label: 'Diterima' },
  { status: 'diproses', label: 'Diproses' },
  { status: 'sampai', label: 'Sampai' },
  { status: 'selesai', label: 'Selesai' },
] as const;

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Tunai',
  debit: 'Kartu Debit',
  credit: 'Kartu Kredit',
  'e-wallet': 'E-Wallet',
  qris: 'QRIS',
  pending: 'Belum dibayar',
};

const NEXT_STATUS: Record<string, { status: string; label: string }> = {
  menunggu_konfirmasi: { status: 'diterima', label: 'Terima' },
  diterima: { status: 'diproses', label: 'Proses' },
  diproses: { status: 'sampai', label: 'Sampai' },
  sampai: { status: 'selesai', label: 'Selesai' },
};

export const getPaymentMethodLabel = (method?: string | null): string => {
  if (!method) return 'Belum dibayar';
  return PAYMENT_METHOD_LABELS[method] || method;
};

export const getOrderSourceLabel = (source?: string | null): string =>
  source === 'customer_catalog' ? 'QR Menu' : 'POS';

export const formatTransactionCode = (trx?: OrderLike | null): string => {
  if (!trx) return '-';
  if (trx.transaction_code) return trx.transaction_code;
  if (trx.id) return `#${String(trx.id).slice(0, 8).toUpperCase()}`;
  return '-';
};

export const isOrderTracked = (order?: OrderLike | null): boolean =>
  order?.outlets?.order_tracking_enabled !== false;

export const nextOrderStatus = (order?: OrderLike | null): { status: string; label: string } | null => {
  if (!order || order.is_cancelled) return null;
  const next = NEXT_STATUS[order.order_status ?? ''] ?? null;
  if (!next || isOrderTracked(order) || order.order_status === 'menunggu_konfirmasi') return next;
  // Same rule as the API: without tracking a paid order goes straight to done.
  return order.payment_method === 'pending' ? null : { status: 'selesai', label: 'Selesai' };
};

export const orderStepIndex = (status?: string | null): number =>
  ORDER_STEPS.findIndex((step) => step.status === status);

export const orderStatusSeverity = (
  order?: OrderLike | null,
): 'danger' | 'success' | 'warn' | 'info' | 'secondary' => {
  if (!order) return 'secondary';
  if (order.is_cancelled) return 'danger';
  if (order.order_status === 'selesai') return 'success';
  if (order.order_status === 'menunggu_konfirmasi' || order.payment_method === 'pending') return 'warn';
  if (
    order.order_status === 'diterima' ||
    order.order_status === 'diproses' ||
    order.order_status === 'sampai'
  ) {
    return 'info';
  }
  return 'secondary';
};
