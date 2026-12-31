import api from '@/plugins/axios.ts';
import { getListTransaction } from '@/modules/transaction/services/api.ts';

const BASE = '/api/v1/cash-sessions';

// Drawer status in one call: setting, open session, suggested opening cash.
export const getActiveCashSession = async (outletId: string, options: any = {}) => {
  return await api.get(`${BASE}/outlet/${outletId}/active`, { ...options });
};

// `params.outlet_id` is required by the API.
export const getListCashSession = async (params: any, options: any = {}) => {
  return await api.get(BASE, { params, ...options });
};

export const getDetailCashSession = async (id: string, options: any = {}) => {
  return await api.get(`${BASE}/${id}`, { ...options });
};

export const openCashSession = async (
  data: { outlet_id: string; opening_cash: number; wallet_id?: string },
  options: any = {},
) => {
  return await api.post(BASE, data, { ...options });
};

export const closeCashSession = async (id: string, data: { closing_cash: number }, options: any = {}) => {
  return await api.patch(`${BASE}/${id}/close`, data, { ...options });
};

export const getCashSessionAuditLog = async (id: string, params: any = {}, options: any = {}) => {
  return await api.get(`${BASE}/${id}/audit-log`, { params, ...options });
};

export const getDailyReport = async (outletId: string, date: string, options: any = {}) => {
  return await api.get(`${BASE}/outlet/${outletId}/daily-report`, { params: { date }, ...options });
};

// Names and types only: the API never sends balances here.
export const getWallets = async (outletId: string, options: any = {}) => {
  return await api.get('/api/v1/wallets', { params: { outlet_id: outletId }, ...options });
};

// Money in or out of a drawer. Reuse `client_ref` when retrying, so it is recorded once.
export const addWalletEntry = async (
  walletId: string,
  data: {
    direction: 'in' | 'out';
    category?: string;
    category_id?: string;
    amount: number;
    note?: string;
    to_wallet_id?: string;
    client_ref?: string;
  },
  options: any = {},
) => {
  return await api.post(`/api/v1/wallets/${walletId}/entries`, data, { ...options });
};

// Unpaid orders of the outlet (payment_method 'pending'). The list endpoint has no payment
// filter, so this counts within the latest 100 non-cancelled orders. null = unknown.
export const getUnpaidCount = async (outletId: string): Promise<number | null> => {
  try {
    const response = await getListTransaction({ outlet_id: outletId, is_cancelled: false, page: 1, limit: 100 });
    const list: any[] = response?.data?.data?.data || [];
    return list.filter((t) => t.payment_method === 'pending').length;
  } catch {
    return null;
  }
};
