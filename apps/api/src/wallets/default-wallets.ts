import { Prisma } from '@prisma/client';
import { PAYMENT_METHODS } from './wallet.constants';

/**
 * Every new outlet gets a drawer (cash) and an account (everything else).
 * Call it in the same database transaction that creates the outlet.
 */
export async function createDefaultWallets(
  tx: Prisma.TransactionClient,
  input: { merchantId: string; outletId: string; userId?: string },
) {
  const base = {
    merchant_id: input.merchantId,
    outlet_id: input.outletId,
    created_by: input.userId ?? null,
    updated_by: input.userId ?? null,
  };
  const drawer = await tx.wallets.create({
    data: { ...base, name: 'Laci Kasir', type: 'cash' },
  });
  const account = await tx.wallets.create({
    data: { ...base, name: 'Rekening', type: 'bank' },
  });
  await tx.outlet_payment_wallets.createMany({
    data: PAYMENT_METHODS.map((method) => ({
      outlet_id: input.outletId,
      payment_method: method,
      wallet_id: method === 'cash' ? drawer.id : account.id,
    })),
  });
}
