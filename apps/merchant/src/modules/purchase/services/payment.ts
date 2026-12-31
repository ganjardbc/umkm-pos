import dayjs from 'dayjs';
import type { Wallet } from '@/modules/wallet/services/api.ts';
import type { PaymentInput } from './api.ts';

// Today means "now"; an earlier day is sent as its noon. Drawers cannot be backdated.
export const paymentInput = (wallets: Wallet[], walletId: string, amount: number, date: Date): PaymentInput => {
  const backdated =
    wallets.find((w) => w.id === walletId)?.type !== 'cash' && !dayjs(date).isSame(new Date(), 'day');
  return {
    wallet_id: walletId,
    amount,
    occurred_at: backdated ? dayjs(date).hour(12).minute(0).second(0).toISOString() : undefined,
  };
};
