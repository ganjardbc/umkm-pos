import type { useAuth } from '../../../helpers/auth';

type Request = ReturnType<typeof useAuth>['request'];

export type Supplier = { id: string; name: string; phone: string | null; note: string | null; is_active: boolean };

export type Payables = {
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
};

export type PurchaseRow = {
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
};

export type PurchaseDetail = Omit<PurchaseRow, 'item_count' | 'supplier'> & {
  note: string | null;
  supplier: { id: string; name: string; phone: string | null } | null;
  outlet: { id: string; name: string };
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
  payments: { entry_id: string; wallet_name: string; amount: number; occurred_at: string; is_reversed: boolean }[];
};

/** Stock spending recorded from Kas & Rekening or a drawer, not part of a purchase yet. */
export type Spending = { id: string; wallet_name: string; amount: number; note: string | null; occurred_at: string };

// A page is capped at 100, so walk every page.
export async function activeSuppliers(request: Request): Promise<Supplier[]> {
  const all: Supplier[] = [];
  for (let page = 1; ; page++) {
    const { data, meta } = await request<{ data: Supplier[]; meta: { totalPages: number } }>(
      `/suppliers?page=${page}&limit=100&is_active=true`,
    );
    all.push(...data);
    if (page >= meta.totalPages) return all;
  }
}

export const getPayables = (request: Request, outletId: string) =>
  request<Payables>(`/suppliers/payables?outlet_id=${outletId}`);
