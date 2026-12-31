import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import type { Sale } from '../../transaction/utils/receipt';
import { ApiError } from '../../../services/api';
import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { DISCOUNT } from '../services/rbac';

export type Ref = { id: string; name: string };
/** An existing unpaid order the cart is being added to. `count` is its item rows when last seen. */
export type AddTo = { id: string; label: string; count: number };
type Stored = {
  lines: cart.Line[];
  discount: cart.Discount;
  pending: cart.CheckoutPayload | null;
  table?: Ref | null;
  customer?: Ref | null;
  addTo?: AddTo | null;
};
const EMPTY: Stored = { lines: [], discount: null, pending: null };

type Cart = Stored & {
  ready: boolean;
  drawer: { walletId?: string; canSell: boolean };
  lastSale: Sale | null;
  /** Set when the server recorded a different total than the cart showed. */
  expectedTotal: number | null;
  setDrawer(drawer: { walletId?: string; canSell: boolean }): void;
  add(product: cart.Product, options?: cart.Option[]): void;
  changeQty(key: string, qty: number): void;
  setNote(key: string, note: string): void;
  setDiscount(discount: cart.Discount): void;
  clear(): void;
  setTable(table: Ref | null): void;
  setCustomer(customer: Ref | null): void;
  setAddTo(addTo: AddTo | null): void;
  /** Resolves with the recorded transaction, or nothing if a send is already running. */
  checkout(method: cart.PaymentMethod | 'pending', cashReceived: number, isOffline: boolean): Promise<Sale | undefined>;
  /** Sends the cart to the order in `addTo` and resolves with its id. */
  addToOrder(): Promise<string | undefined>;
  discardPending(): void;
};

const CartContext = createContext<Cart | null>(null);

export const useCart = () => {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart outside CartProvider');
  return value;
};

async function deviceId() {
  let id = await AsyncStorage.getItem('APP_DEVICE_ID');
  if (!id) await AsyncStorage.setItem('APP_DEVICE_ID', (id = cart.uuid()));
  return id;
}

/** Sits above the guarded screens and persists, so an expired session does not lose the order. */
export function CartProvider({ children }: { children: ReactNode }) {
  const { session, outlet, request } = useAuth();
  // Per user and outlet: stock and prices must not follow a switch to another outlet.
  const key = session && outlet ? `APP_CART:${session.userId}:${outlet.id}` : null;
  const [state, setState] = useState<Stored & { key: string | null }>({ ...EMPTY, key: null });
  const [drawer, setDrawer] = useState<{ walletId?: string; canSell: boolean }>({ canSell: false });
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [expectedTotal, setExpectedTotal] = useState<number | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!key) return;
    setDrawer({ canSell: false });
    AsyncStorage.getItem(key)
      .then((raw) => setState({ ...(raw ? (JSON.parse(raw) as Stored) : EMPTY), key }))
      .catch(() => setState({ ...EMPTY, key }));
  }, [key]);

  const ready = !!key && state.key === key;
  const current: Stored = ready ? state : EMPTY;

  const save = (next: Stored) => {
    if (!key) return Promise.resolve();
    setState({ ...next, key });
    return AsyncStorage.setItem(key, JSON.stringify(next));
  };

  // A checkout whose outcome is unknown locks the order until it is resolved.
  const edit = (change: Partial<Stored>) => {
    if (ready && !current.pending) save({ ...current, ...change });
  };

  const checkout = async (method: cart.PaymentMethod | 'pending', cashReceived: number, isOffline: boolean) => {
    if (!ready || !outlet || busy.current) return;
    busy.current = true;
    try {
      // A retry resends exactly what was sent, under the same client_ref: the API then
      // returns the sale if it was recorded, instead of selling twice.
      const payload =
        current.pending ??
        cart.checkoutPayload({
          outletId: outlet.id,
          walletId: drawer.walletId,
          deviceId: await deviceId(),
          clientRef: cart.uuid(),
          lines: current.lines,
          discount: outlet.permissions.includes(DISCOUNT) ? current.discount : null,
          method,
          cashReceived,
          isOffline,
          tableId: current.table?.id,
          customerId: current.customer?.id,
        });
      await save({ ...current, pending: payload });
      // Cart prices can be old; the server prices the sale itself.
      const shown = cart.totals(current.lines, payload.discount_type ? current.discount : null).total;
      try {
        const sale = await request<Sale>('/transactions', { method: 'POST', body: payload });
        setLastSale(sale);
        setExpectedTotal(Number(sale.total_amount) === shown ? null : shown);
        await save(EMPTY);
        return sale;
      } catch (error) {
        // Only a 4xx proves nothing was recorded. Timeouts and 5xx stay pending.
        const rejected = error instanceof ApiError && error.status >= 400 && error.status < 500;
        if (rejected) await save({ ...current, pending: null });
        throw error;
      }
    } finally {
      busy.current = false;
    }
  };

  // Adding items has no idempotency key, so look at the order before every send: if it
  // changed since last seen (a lost response, or someone else), stop and let the cashier check.
  const addToOrder = async () => {
    const target = current.addTo;
    if (!ready || !target || busy.current) return;
    busy.current = true;
    try {
      const order = await request<Sale>(`/transactions/${target.id}`);
      const count = order.transaction_items.length;
      // The count is only refreshed by "Tambah item" on the order: that is the cashier's acknowledgement.
      if (count !== target.count) {
        throw new Error('Pesanan sudah berubah (mungkin item sudah masuk). Cek detailnya sebelum menambah lagi.');
      }
      await request(`/transactions/${target.id}/items`, { method: 'PATCH', body: { items: cart.itemsPayload(current.lines) } });
      await save(EMPTY);
      return target.id;
    } finally {
      busy.current = false;
    }
  };

  return (
    <CartContext.Provider
      value={{
        ...current,
        ready,
        drawer,
        lastSale,
        expectedTotal,
        setDrawer,
        add: (product, options) => edit({ lines: cart.addLine(current.lines, product, options) }),
        changeQty: (lineKey, qty) => edit({ lines: cart.setQty(current.lines, lineKey, qty) }),
        setNote: (lineKey, note) => edit({ lines: cart.setNote(current.lines, lineKey, note) }),
        setDiscount: (discount) => edit({ discount }),
        clear: () => edit({ lines: [], discount: null, table: null, customer: null }),
        setTable: (table) => edit({ table }),
        setCustomer: (customer) => edit({ customer }),
        setAddTo: (addTo) => edit({ addTo }),
        addToOrder,
        checkout,
        discardPending: () => {
          save({ ...current, pending: null });
        },
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
