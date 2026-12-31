import { Prisma } from '@prisma/client';

/**
 * Gives the merchant's owners their role at a new outlet. PermissionGuard lets an
 * owner into any outlet, but the outlet header, login payload, cancel approval
 * and expected cash all read the role at that outlet.
 * Call it in the same database transaction that creates the outlet.
 */
export async function assignOwnersToOutlet(
  tx: Prisma.TransactionClient,
  input: { merchantId: string; outletId: string; userId?: string },
) {
  const owners = await tx.user_roles.findMany({
    where: {
      roles: { name: 'owner' },
      users: { merchant_id: input.merchantId },
    },
    select: { user_id: true, role_id: true },
    distinct: ['user_id', 'role_id'],
  });
  if (!owners.length) return;
  await tx.user_roles.createMany({
    data: owners.map((owner) => ({
      ...owner,
      outlet_id: input.outletId,
      created_by: input.userId ?? null,
      updated_by: input.userId ?? null,
    })),
  });
}
