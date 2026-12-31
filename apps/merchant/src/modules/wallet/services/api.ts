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
  category_name: string | null;
  amount: number;
  note: string | null;
  occurred_at: string;
  created_by_name: string | null;
  transfer_id: string | null;
  reverses_entry_id: string | null;
  is_reversed: boolean;
}

export interface Movement {
  direction: 'in' | 'out';
  category?: string;
  category_id?: string;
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

export interface EntryCategory {
  id: string;
  name: string;
  direction: 'in' | 'out';
  base_category: string;
  is_active: boolean;
}

const CATEGORY_BASE = '/api/v1/entry-categories';

export const getEntryCategories = async (): Promise<EntryCategory[]> =>
  (await api.get(CATEGORY_BASE)).data.data;

export const createEntryCategory = async (data: Pick<EntryCategory, 'name' | 'direction' | 'base_category'>) =>
  (await api.post(CATEGORY_BASE, data)).data.data;

export const updateEntryCategory = async (
  id: string,
  data: Partial<Pick<EntryCategory, 'name' | 'base_category' | 'is_active'>>,
) => (await api.patch(`${CATEGORY_BASE}/${id}`, data)).data.data;

export const reverseEntry = async (id: string) =>
  (await api.post(`/api/v1/wallet-entries/${id}/reverse`, {})).data.data;

export interface FlowRow {
  category: string;
  category_id: string | null;
  category_name: string | null;
  amount: number;
}

export interface Flow {
  opening_balance: number;
  in: FlowRow[];
  out: FlowRow[];
  total_in: number;
  total_out: number;
  closing_balance: number;
}

export interface CashFlowReport {
  wallets: (Flow & { id: string; name: string; outlet_name: string | null })[];
  totals: Flow & { transfer_net: number };
}

export interface CashFlowQuery {
  date_from: string;
  date_to: string;
  outlet_id: string;
  wallet_id?: string;
}

export const getCashFlow = async (params: CashFlowQuery): Promise<CashFlowReport> =>
  (await api.get('/api/v1/reports/cash-flow', { params })).data.data;

export const exportCashFlow = async (params: CashFlowQuery): Promise<Blob> =>
  (await api.get('/api/v1/reports/export/cash-flow', { params, responseType: 'blob' })).data;
