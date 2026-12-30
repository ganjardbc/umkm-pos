import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'permission';

/**
 * Decorator to require specific permission for endpoint access
 * Usage: @RequirePermission('product.create')
 * With several codes, any one of them is enough.
 *
 * This will be checked by PermissionGuard
 */
export const RequirePermission = (...permissions: string[]) =>
  SetMetadata(PERMISSION_KEY, permissions);
