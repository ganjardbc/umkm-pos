// Pure cart rules, ported from apps/merchant (cashier store, option dialog, discount) and
// matched to the API's pricing. No React Native imports: cart.check.ts runs this in Node.
export type Option = { option_id: string; group_name: string; name: string; price_delta: number };
export type OptionGroup = {
  id: string;
  name: string;
  is_required: boolean;
  allow_multiple: boolean;
  product_options: { id: string; name: string; price_delta: string | number }[];
};
export type Product = {
  id: string;
  name: string;
  price: string | number;
  stock_qty: number;
  is_active?: boolean;
  min_stock?: number;
  thumbnail?: string | null;
  product_categories?: { name: string } | null;
  product_option_groups?: OptionGroup[];
};
export type Line = {
  key: string;
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  stock: number;
  options: Option[];
  thumbnail?: string | null;
  category?: string;
  note?: string;
};
export type Discount = { type: 'amount' | 'percent'; value: number } | null;
export type PaymentMethod = 'cash' | 'debit' | 'e-wallet' | 'qris';

export const money = (n: number) => Number(n.toFixed(2));

export const qtyInCart = (lines: Line[], productId: string) =>
  lines.reduce((sum, l) => (l.productId === productId ? sum + l.qty : sum), 0);

/** Same product with the same options is one line. Never exceeds the outlet's stock. */
export function addLine(lines: Line[], product: Product, options: Option[] = []): Line[] {
  if (qtyInCart(lines, product.id) >= product.stock_qty) return lines;
  const key = [product.id, ...options.map((o) => o.option_id).sort()].join('::');
  if (lines.some((l) => l.key === key)) {
    return lines.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
  }
  const unitPrice = money(Number(product.price) + options.reduce((sum, o) => sum + o.price_delta, 0));
  return [
    ...lines,
    {
      key,
      productId: product.id,
      name: product.name,
      unitPrice,
      qty: 1,
      stock: product.stock_qty,
      options,
      thumbnail: product.thumbnail,
      category: product.product_categories?.name,
    },
  ];
}

/** qty <= 0 removes the line; above stock is ignored. */
export function setQty(lines: Line[], key: string, qty: number): Line[] {
  const line = lines.find((l) => l.key === key);
  if (!line) return lines;
  if (qty <= 0) return lines.filter((l) => l.key !== key);
  if (qtyInCart(lines, line.productId) - line.qty + qty > line.stock) return lines;
  return lines.map((l) => (l.key === key ? { ...l, qty } : l));
}

export const setNote = (lines: Line[], key: string, note: string) =>
  lines.map((l) => (l.key === key ? { ...l, note } : l));

export function totals(lines: Line[], discount: Discount) {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  let off = 0;
  if (discount && discount.value > 0) {
    const raw =
      discount.type === 'percent' ? (subtotal * Math.min(discount.value, 100)) / 100 : discount.value;
    off = Math.min(money(raw), subtotal);
  }
  return { subtotal: money(subtotal), discount: off, total: money(subtotal - off) };
}

/** Required single-choice groups start on their first option. */
export const defaultChoices = (groups: OptionGroup[]): Record<string, string[]> =>
  Object.fromEntries(
    groups.map((g) => [
      g.id,
      g.is_required && !g.allow_multiple && g.product_options[0] ? [g.product_options[0].id] : [],
    ]),
  );

export function toggleChoice(group: OptionGroup, chosen: string[], optionId: string): string[] {
  if (chosen.includes(optionId)) {
    if (group.is_required && !group.allow_multiple) return chosen;
    return chosen.filter((id) => id !== optionId);
  }
  return group.allow_multiple ? [...chosen, optionId] : [optionId];
}

export const choicesComplete = (groups: OptionGroup[], chosen: Record<string, string[]>) =>
  groups.every((g) => !g.is_required || (chosen[g.id]?.length ?? 0) > 0);

export const chosenOptions = (groups: OptionGroup[], chosen: Record<string, string[]>): Option[] =>
  groups.flatMap((g) =>
    g.product_options
      .filter((o) => chosen[g.id]?.includes(o.id))
      .map((o) => ({ option_id: o.id, group_name: g.name, name: o.name, price_delta: Number(o.price_delta) })),
  );

// Idempotency key and device id: uniqueness matters here, secrecy does not.
export const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

export function checkoutPayload(input: {
  outletId: string;
  shiftId?: string;
  deviceId: string;
  clientRef: string;
  lines: Line[];
  discount: Discount;
  /** 'pending' creates an unpaid order ("Buat Pesanan"): no discount, no cash. */
  method: PaymentMethod | 'pending';
  cashReceived: number;
  tableId?: string;
  customerId?: string;
}) {
  const held = input.method === 'pending';
  const { total, discount: off } = totals(input.lines, held ? null : input.discount);
  const cash = input.method === 'cash';
  return {
    outlet_id: input.outletId,
    shift_id: input.shiftId,
    payment_method: input.method,
    is_offline: false,
    device_id: input.deviceId,
    client_ref: input.clientRef,
    ...(held && { pay_now: false }),
    table_id: input.tableId,
    customer_id: input.customerId,
    cash_received: cash ? input.cashReceived : undefined,
    change_amount: cash ? money(input.cashReceived - total) : undefined,
    ...(off > 0 && input.discount && { discount_type: input.discount.type, discount_value: input.discount.value }),
    items: itemsPayload(input.lines),
  };
}

export const itemsPayload = (lines: Line[]) =>
  lines.map((l) => ({
    product_id: l.productId,
    qty: l.qty,
    customer_note: l.note?.trim() || undefined,
    option_ids: l.options.length ? l.options.map((o) => o.option_id) : undefined,
  }));
export type CheckoutPayload = ReturnType<typeof checkoutPayload>;

export function rupiah(value: string | number): string {
  const n = money(Number(value));
  const [whole, cents] = Math.abs(n).toString().split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp${grouped}${cents ? `,${cents.padEnd(2, '0')}` : ''}`;
}

/** The stock warning to show for a product, if any. Sold out wins over low. */
export function stockTag(stock: number, min = 0) {
  if (stock <= 0) return { label: 'Habis', severity: 'danger' } as const;
  if (stock <= min) return { label: 'Stok Menipis', severity: 'warn' } as const;
  return null;
}
