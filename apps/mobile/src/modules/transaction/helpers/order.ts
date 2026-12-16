// Pure order rules, mirroring the web detail page. The API stays the final guard.
type Order = { is_cancelled?: boolean; payment_method: string; order_status?: string };

const NEXT: Record<string, { status: string; label: string }> = {
  menunggu_konfirmasi: { status: 'diterima', label: 'Terima' },
  diterima: { status: 'diproses', label: 'Proses' },
  diproses: { status: 'sampai', label: 'Sampai' },
  sampai: { status: 'selesai', label: 'Selesaikan' },
};

export const nextStatus = (order: Order) =>
  order.is_cancelled ? null : (NEXT[order.order_status ?? ''] ?? null);

export const canPay = (order: Order) => !order.is_cancelled && order.payment_method === 'pending';

export const canAddItems = (order: Order) => canPay(order) && order.order_status !== 'selesai';

export const canSubmitCancel = (reason: string, pin: string, needsPin: boolean) =>
  reason.trim().length >= 3 && (!needsPin || /^\d{6}$/.test(pin));
