import { ForbiddenException } from '@nestjs/common';
import { WalletsService } from '../wallets/wallets.service';

/**
 * Outlets whose purchases the user may read, narrowed to one when asked.
 * PermissionGuard cannot scope a list without an outlet, so services do it.
 */
export const readableOutlets = async (
  wallets: WalletsService,
  merchantId: string,
  userId: string,
  outletId?: string,
): Promise<'all' | string[]> => {
  const scope = await wallets.outletsWith('purchase.read', merchantId, userId);
  if (!outletId) return scope;
  if (scope !== 'all' && !scope.includes(outletId)) {
    throw new ForbiddenException('You do not have access to this outlet');
  }
  return [outletId];
};
