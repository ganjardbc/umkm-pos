import api from '@/plugins/axios.ts';
import type { CostBasis } from '@/modules/purchase/helpers/purchase.ts';

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  note: string | null;
  is_active: boolean;
}

export interface SupplierInput {
  name?: string;
  phone?: string;
  note?: string;
  is_active?: boolean;
}

export interface Payables {
  total_debt: number;
  total_overdue: number;
  // Without a supplier: a cash purchase whose payment was corrected.
  suppliers: {
    supplier_id: string | null;
    name: string | null;
    debt: number;
    overdue: number;
    // Due today or in the next 7 days.
    due_soon: number;
    next_due_on: string | null;
  }[];
}

export interface PurchaseRow {
  id: string;
  purchased_on: string;
  due_on: string | null;
  invoice_no: string | null;
  supplier: { id: string; name: string } | null;
  item_count: number;
  total: number;
  paid: number;
  debt: number;
  status: 'paid' | 'partial' | 'unpaid' | 'cancelled';
  is_overdue: boolean;
}

export interface Paged<T> {
  data: T[];
  meta: { total: number; totalPages: number };
}

const SUPPLIERS = '/api/v1/suppliers';
const PURCHASES = '/api/v1/purchases';

export const getSuppliers = async (params: {
  page: number;
  limit: number;
  search?: string;
  is_active?: boolean;
}): Promise<Paged<Supplier>> => (await api.get(SUPPLIERS, { params })).data.data;

// A page is capped at 100, so walk every page.
export const getActiveSuppliers = async (): Promise<Supplier[]> => {
  const all: Supplier[] = [];
  for (let page = 1; ; page++) {
    const { data, meta } = await getSuppliers({ page, limit: 100, is_active: true });
    all.push(...data);
    if (page >= meta.totalPages) return all;
  }
};

export const createSupplier = async (data: SupplierInput): Promise<Supplier> =>
  (await api.post(SUPPLIERS, data)).data.data;

export const updateSupplier = async (id: string, data: SupplierInput): Promise<Supplier> =>
  (await api.patch(`${SUPPLIERS}/${id}`, data)).data.data;

export const getPayables = async (outletId: string): Promise<Payables> =>
  (await api.get(`${SUPPLIERS}/payables`, { params: { outlet_id: outletId } })).data.data;

export const getPurchases = async (params: {
  outlet_id: string;
  page: number;
  limit: number;
  status?: 'open';
}): Promise<Paged<PurchaseRow>> => (await api.get(PURCHASES, { params })).data.data;

export interface PaymentInput {
  wallet_id: string;
  amount: number;
  occurred_at?: string;
}

export interface PurchaseInput {
  outlet_id: string;
  supplier_id?: string;
  purchased_on: string;
  due_on?: string;
  invoice_no?: string;
  note?: string;
  items: { product_id: string; qty: number; subtotal: number }[];
  payment?: PaymentInput;
  entry_ids?: string[];
  client_ref: string;
}

export interface PurchaseDetail extends Omit<PurchaseRow, 'item_count' | 'supplier'> {
  note: string | null;
  supplier: { id: string; name: string; phone: string | null } | null;
  outlet: { id: string; name: string };
  cancelled_at: string | null;
  cancel_reason: string | null;
  items: {
    id: string;
    product_id: string | null;
    product_name: string;
    qty: number;
    subtotal: number;
    stock_before: number;
    cost_before: number;
    cost_after: number;
  }[];
  payments: {
    entry_id: string;
    wallet_name: string;
    amount: number;
    occurred_at: string;
    is_reversed: boolean;
  }[];
}

type PaidPurchase = PurchaseDetail & { wallet_negative: boolean };

export const getPurchase = async (id: string): Promise<PurchaseDetail> =>
  (await api.get(`${PURCHASES}/${id}`)).data.data;

export const createPurchase = async (data: PurchaseInput): Promise<PaidPurchase> =>
  (await api.post(PURCHASES, data)).data.data;

export const payPurchase = async (id: string, data: PaymentInput & { client_ref: string }): Promise<PaidPurchase> =>
  (await api.post(`${PURCHASES}/${id}/payments`, data)).data.data;

export interface PurchaseUpdate {
  supplier_id?: string | null;
  due_on?: string | null;
  invoice_no?: string | null;
  note?: string | null;
  items?: { id: string; subtotal: number }[];
}

export const updatePurchase = async (
  id: string,
  data: PurchaseUpdate,
): Promise<PurchaseDetail & { cost_kept: string[] }> => (await api.patch(`${PURCHASES}/${id}`, data)).data.data;

// cost_kept: products whose cost changed since, so it was not put back.
export const cancelPurchase = async (id: string, reason: string): Promise<PurchaseDetail & { cost_kept: string[] }> =>
  (await api.post(`${PURCHASES}/${id}/cancel`, { reason })).data.data;

export const getCostBasis = async (productId: string): Promise<CostBasis> =>
  (await api.get(`${PURCHASES}/cost`, { params: { product_id: productId } })).data.data;

// Stock spending recorded from Kas & Rekening or a drawer, not part of a purchase yet.
export interface Spending {
  id: string;
  wallet_name: string;
  amount: number;
  note: string | null;
  occurred_at: string;
}

export const getUnlinkedSpending = async (params: {
  outlet_id: string;
  date_from: string;
  date_to?: string;
}): Promise<Spending[]> => (await api.get(`${PURCHASES}/unlinked-spending`, { params })).data.data;

export const linkSpending = async (id: string, entryIds: string[]): Promise<PurchaseDetail> =>
  (await api.post(`${PURCHASES}/${id}/link-spending`, { entry_ids: entryIds })).data.data;

export interface PurchasePrice {
  id: string;
  purchase_id: string;
  purchased_on: string;
  supplier_name: string | null;
  outlet_name: string;
  qty: number;
  unit_price: number;
}

export const getPriceHistory = async (productId: string): Promise<PurchasePrice[]> =>
  (await api.get(`${PURCHASES}/price-history`, { params: { product_id: productId } })).data.data;

interface PurchaseTotals {
  purchase_count: number;
  total: number;
  paid: number;
  debt: number;
}

export interface PurchaseReport {
  totals: PurchaseTotals;
  suppliers: (PurchaseTotals & { supplier_id: string | null; name: string | null })[];
  products: { product_id: string | null; name: string; qty: number; total: number }[];
}

interface PurchaseReportQuery {
  date_from: string;
  date_to: string;
  outlet_id: string;
}

export const getPurchaseReport = async (params: PurchaseReportQuery): Promise<PurchaseReport> =>
  (await api.get('/api/v1/reports/purchases', { params })).data.data;

export const exportPurchaseReport = async (params: PurchaseReportQuery): Promise<Blob> =>
  (await api.get('/api/v1/reports/export/purchases', { params, responseType: 'blob' })).data;
