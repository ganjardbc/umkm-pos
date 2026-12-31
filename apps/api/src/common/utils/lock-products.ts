import type { Prisma } from '@prisma/client';

/**
 * Locks product rows in id order. Everything that changes stock or adds sale
 * items takes the shared lock after its wallet and before its first write that
 * names a product; a purchase takes the exclusive one to change their cost.
 * Without it the foreign-key locks of those writes would deadlock with it.
 */
export const lockProducts = async (
  tx: Prisma.TransactionClient,
  productIds: (string | null)[],
  mode: 'SHARE' | 'UPDATE' = 'SHARE',
) => {
  const ids = [...new Set(productIds.filter((id) => id !== null))];
  if (!ids.length) return;
  await tx.$queryRawUnsafe(
    `SELECT id FROM products FORCE INDEX (PRIMARY)
     WHERE id IN (${ids.map(() => '?').join(', ')}) ORDER BY id FOR ${mode}`,
    ...ids,
  );
};
