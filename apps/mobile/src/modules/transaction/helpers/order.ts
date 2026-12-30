// Pure order rules, mirroring the web detail page. The API stays the final guard.
type Order = { is_cancelled?: boolean; payment_method: string; order_status?: string };

export const ORDER_STEPS = [
  { status: 'menunggu_konfirmasi', label: 'Konfirmasi' },
  { status: 'diterima', label: 'Diterima' },
  { status: 'diproses', label: 'Diproses' },
  { status: 'sampai', label: 'Sampai' },
  { status: 'selesai', label: 'Selesai' },
] as const;

const NEXT: Record<string, { status: string; label: string }> = {
  menunggu_konfirmasi: { status: 'diterima', label: 'Terima Pesanan' },
  diterima: { status: 'diproses', label: 'Mulai Proses' },
  diproses: { status: 'sampai', label: 'Tandai Sampai' },
  sampai: { status: 'selesai', label: 'Selesaikan Pesanan' },
};

export const nextStatus = (order: Order) =>
  order.is_cancelled ? null : (NEXT[order.order_status ?? ''] ?? null);

export const orderStepIndex = (status?: string) =>
  ORDER_STEPS.findIndex((s) => s.status === status);

export function orderStatusSeverity(order: Order): 'danger' | 'success' | 'warn' | 'info' | 'secondary' {
  if (order.is_cancelled) return 'danger';
  if (order.order_status === 'selesai') return 'success';
  if (order.order_status === 'menunggu_konfirmasi' || order.payment_method === 'pending') return 'warn';
  if (order.order_status === 'diterima' || order.order_status === 'diproses' || order.order_status === 'sampai') return 'info';
  return 'secondary';
}

export const canPay = (order: Order) => !order.is_cancelled && order.payment_method === 'pending';

export const canAddItems = (order: Order) => canPay(order) && order.order_status !== 'selesai';

export const canSubmitCancel = (reason: string, pin: string, needsPin: boolean) =>
  reason.trim().length >= 3 && (!needsPin || /^\d{6}$/.test(pin));
