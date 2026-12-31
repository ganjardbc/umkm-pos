import { SetMetadata } from '@nestjs/common';

export const OUTLET_FROM_KEY = 'outletFrom';

export type OutletFromRule = {
  model:
    | 'transactions'
    | 'store_tables'
    | 'cash_sessions'
    | 'wallets'
    | 'purchases';
  param: string;
};

/**
 * For routes that name a record instead of an outlet: PermissionGuard checks the
 * permission at that record's outlet. No-op on routes without the param.
 */
export const OutletFrom = (model: OutletFromRule['model'], param = 'id') =>
  SetMetadata(OUTLET_FROM_KEY, { model, param });
