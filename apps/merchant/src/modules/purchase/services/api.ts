import api from '@/plugins/axios.ts';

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
  suppliers: { supplier_id: string | null; debt: number; overdue: number; next_due_on: string | null }[];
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

export const getSuppliers = async (params: {
  page: number;
  limit: number;
  search?: string;
  is_active?: boolean;
}): Promise<Paged<Supplier>> => (await api.get(SUPPLIERS, { params })).data.data;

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
}): Promise<Paged<PurchaseRow>> => (await api.get('/api/v1/purchases', { params })).data.data;
