import api from '@/plugins/axios.ts';

const BASE = '/api/v1/wallets';

export interface Wallet {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet';
  outlet_id: string | null;
  outlet_name: string | null;
  balance: number;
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
export const getWalletBalances = async (outletId: string): Promise<Wallet[]> =>
  (await api.get(`${BASE}/balances`, { params: { outlet_id: outletId } })).data.data;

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
