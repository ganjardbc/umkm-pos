import api from '@/plugins/axios.ts';

const BASE = '/api/v1/wallets';

export interface Wallet {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet';
  outlet_id: string | null;
  outlet_name: string | null;
  balance: number;
  is_active: boolean;
}

export interface PaymentDestination {
  payment_method: string;
  wallet_id: string;
}

export interface WalletEntry {
  id: string;
  direction: 'in' | 'out';
  category: string;
  amount: number;
  note: string | null;
  occurred_at: string;
  created_by_name: string | null;
}

export interface Movement {
  direction: 'in' | 'out';
  category: string;
  amount: number;
  to_wallet_id?: string;
  note?: string;
  occurred_at?: string;
  client_ref: string;
}

// The outlet's wallets, plus shared ones for an owner.
export const getWalletBalances = async (outletId: string, includeInactive = false): Promise<Wallet[]> =>
  (await api.get(`${BASE}/balances`, { params: { outlet_id: outletId, include_inactive: includeInactive || undefined } }))
    .data.data;

export const getWalletEntries = async (
  walletId: string,
  params: { page: number; limit: number; date_from?: string; date_to?: string },
) => (await api.get(`${BASE}/${walletId}/entries`, { params })).data.data;

export const createMovement = async (walletId: string, data: Movement) =>
  (await api.post(`${BASE}/${walletId}/movements`, data)).data.data;

export const adjustBalance = async (
  walletId: string,
  data: { actual_balance: number; note?: string; client_ref: string },
) => (await api.post(`${BASE}/${walletId}/adjust`, data)).data.data;

// No outlet_id: shared by every outlet (owner only).
export const createWallet = async (data: { name: string; type: Wallet['type']; outlet_id?: string }) =>
  (await api.post(BASE, data)).data.data;

export const updateWallet = async (
  id: string,
  data: { name?: string; type?: Wallet['type']; is_active?: boolean },
) => (await api.patch(`${BASE}/${id}`, data)).data.data;

const destinations = (outletId: string) => `/api/v1/outlets/${outletId}/payment-wallets`;

export const getPaymentDestinations = async (outletId: string): Promise<PaymentDestination[]> =>
  (await api.get(destinations(outletId))).data.data;

export const setPaymentDestinations = async (outletId: string, methods: PaymentDestination[]) =>
  (await api.put(destinations(outletId), { methods })).data.data;
