export interface CartOption {
  option_id: string;
  group_name: string;
  name: string;
  price_delta: number;
}

export interface CartItem {
  // Cart line identity: product id + chosen options. The same product with
  // different options is a separate line.
  key: string;
  // Product id (what the API calls product_id).
  id: string;
  name: string;
  // Unit price including option deltas.
  price: string;
  quantity: number;
  stock_qty: number;
  thumbnail: string | null;
  category: string;
  options: CartOption[];
  customer_note?: string;
}

export interface CheckoutItemPayload {
  product_id: string;
  qty: number;
  customer_note?: string;
  option_ids?: string[];
}

export interface PendingCheckoutPayload {
  outlet_id: string;
  payment_method: string;
  pay_now?: boolean;
  is_offline: boolean;
  device_id: string;
  client_ref: string;
  table_id?: string;
  customer_id?: string;
  cash_wallet_id?: string;
  cash_received?: number;
  change_amount?: number;
  discount_type?: string;
  discount_value?: number | null;
  items: CheckoutItemPayload[];
}

export interface StoredCart {
  items: CartItem[];
  pendingCheckout: PendingCheckoutPayload | null;
}

export const EMPTY_STORED_CART: StoredCart = {
  items: [],
  pendingCheckout: null,
};

// Idempotency key and device id: uniqueness matters here, secrecy does not.
export const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

// Per user and outlet: stock and prices must not follow a switch to another outlet.
export const cartStorageKey = (
  userId?: string | number | null,
  outletId?: string | number | null,
): string | null => {
  if (!userId || !outletId) return null;
  return `APP_CART:${userId}:${outletId}`;
};

export const parseStoredCart = (raw: string | null): StoredCart => {
  if (!raw) return { items: [], pendingCheckout: null };
  try {
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    const pendingCheckout =
      parsed?.pendingCheckout && typeof parsed.pendingCheckout === 'object'
        ? (parsed.pendingCheckout as PendingCheckoutPayload)
        : null;
    return { items, pendingCheckout };
  } catch {
    return { items: [], pendingCheckout: null };
  }
};

export const buildCheckoutItems = (items: CartItem[]): CheckoutItemPayload[] =>
  items.map((item) => ({
    product_id: item.id,
    qty: item.quantity,
    customer_note: item.customer_note?.trim() || undefined,
    option_ids: item.options?.length ? item.options.map((o) => o.option_id) : undefined,
  }));

export const buildCheckoutPayload = (input: {
  outletId: string;
  paymentMethod: string;
  isOffline: boolean;
  deviceId: string;
  clientRef: string;
  tableId?: string;
  customerId?: string;
  cashWalletId?: string;
  cashReceived?: number;
  changeAmount?: number;
  discountType?: string;
  discountValue?: number | null;
  discountAmount?: number;
  items: CartItem[];
}): PendingCheckoutPayload => {
  const held = input.paymentMethod === 'pending';
  const cash = input.paymentMethod === 'cash';
  const hasDiscount = !held && (input.discountAmount ?? 0) > 0 && Boolean(input.discountType);

  return {
    outlet_id: input.outletId,
    payment_method: input.paymentMethod,
    ...(held && { pay_now: false }),
    is_offline: input.isOffline,
    device_id: input.deviceId,
    client_ref: input.clientRef,
    table_id: input.tableId || undefined,
    customer_id: input.customerId || undefined,
    // An unpaid order gets its drawer when it is paid.
    cash_wallet_id: held ? undefined : input.cashWalletId || undefined,
    cash_received: cash ? input.cashReceived : undefined,
    change_amount: cash ? input.changeAmount : undefined,
    ...(hasDiscount && {
      discount_type: input.discountType,
      discount_value: input.discountValue ?? undefined,
    }),
    items: buildCheckoutItems(input.items),
  };
};

// A retry resends exactly what was sent, under the same client_ref: the API then
// returns the sale if it was recorded, instead of selling twice.
export const resolveCheckoutPayload = (
  pending: PendingCheckoutPayload | null,
  buildFresh: () => PendingCheckoutPayload,
): PendingCheckoutPayload => pending ?? buildFresh();

// Only a 4xx proves nothing was recorded. Timeouts (undefined) and 5xx stay pending.
export const isCheckoutRejected = (status?: number | null): boolean =>
  typeof status === 'number' && status >= 400 && status < 500;
