import type { useAuth } from '../../../helpers/auth';

type Request = ReturnType<typeof useAuth>['request'];

export type WalletType = 'cash' | 'bank' | 'ewallet';

export type Wallet = {
  id: string;
  name: string;
  type: WalletType;
  outlet_id: string | null;
  outlet_name: string | null;
  balance: number;
  is_active: boolean;
};

/** The outlet's wallets, plus shared ones for an owner. */
export const getBalances = (request: Request, outletId: string, includeInactive = false) =>
  request<Wallet[]>(`/wallets/balances?outlet_id=${outletId}${includeInactive ? '&include_inactive=true' : ''}`);
