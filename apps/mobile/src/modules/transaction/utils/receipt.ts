// Ported from printReceipt (bytes) and buildReceiptText in apps/merchant.
import { rupiah } from '../../../helpers/format.ts';
import { bold, center, feed, left, line, reset } from '../../printer/utils/escpos.ts';

export type Sale = {
  id: string;
  created_at: string;
  payment_method: string;
  total_amount: string | number;
  cash_received?: string | number | null;
  change_amount?: string | number | null;
  discount_amount?: string | number | null;
  is_offline?: boolean;
  transaction_items: {
    product_name_snapshot: string;
    options_snapshot?: { name: string }[] | null;
    customer_note?: string | null;
    price_snapshot: string | number;
    qty: number;
    subtotal: string | number;
  }[];
};
export type Header = { outlet: string; cashier: string };

export const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Tunai',
  debit: 'Kartu Debit',
  'e-wallet': 'E-Wallet',
  qris: 'QRIS',
  pending: 'Belum dibayar',
};

const stamp = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

const row = (key: string, value: string, columns: number) => {
  const space = columns - key.length - value.length;
  return space > 0 ? key + ' '.repeat(space) + value : `${key}\n${value.padStart(columns)}`;
};

/** Left/right pairs shared by the printed and the shared-as-text receipt. */
function summary(sale: Sale): [string, string][] {
  const rows: [string, string][] = [];
  const off = Number(sale.discount_amount ?? 0);
  if (off > 0) {
    rows.push(['Subtotal', rupiah(Number(sale.total_amount) + off)], ['Diskon', rupiah(-off)]);
  }
  rows.push(['Total', rupiah(sale.total_amount)]);
  rows.push(['Bayar', PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method]);
  if (sale.payment_method === 'cash') {
    rows.push(['Tunai', rupiah(sale.cash_received ?? 0)], ['Kembalian', rupiah(sale.change_amount ?? 0)]);
  }
  if (sale.is_offline) rows.push(['Mode', 'OFFLINE']);
  return rows;
}

function body(sale: Sale, columns: number): string[] {
  const rule = '-'.repeat(columns);
  return [
    ...sale.transaction_items.flatMap((item) => [
      item.product_name_snapshot,
      ...(item.options_snapshot?.length ? [`  + ${item.options_snapshot.map((o) => o.name).join(', ')}`] : []),
      row(`  ${item.qty}x ${rupiah(item.price_snapshot)}`, rupiah(item.subtotal), columns),
    ]),
    rule,
    ...summary(sale).map(([key, value]) => row(key, value, columns)),
    rule,
  ];
}

const head = (sale: Sale, header: Header, columns: number) => [
  `No: ${sale.id.slice(0, 8).toUpperCase()}`,
  stamp(sale.created_at),
  `Kasir: ${header.cashier}`,
  '-'.repeat(columns),
];

export function receiptBytes(sale: Sale, header: Header, columns = 32): number[] {
  return [
    ...reset,
    ...center, ...bold(true), ...line(header.outlet), ...bold(false),
    ...left, ...[...head(sale, header, columns), ...body(sale, columns)].flatMap(line),
    ...center, ...line('Terima kasih!'),
    ...feed(4),
  ];
}

export const receiptText = (sale: Sale, header: Header): string =>
  [header.outlet, ...head(sale, header, 24), ...body(sale, 24), 'Terima kasih!'].join('\n');
