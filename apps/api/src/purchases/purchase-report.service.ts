import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { WalletsService } from '../wallets/wallets.service';
import { PurchaseReportDto } from './dto/purchase.dto';
import { readableOutlets } from './purchase-scope';
import { purchaseState } from './purchases.service';

const HISTORY_SIZE = 10;
const STATUS = {
  paid: 'Lunas',
  partial: 'Dibayar sebagian',
  unpaid: 'Belum dibayar',
  cancelled: 'Dibatalkan',
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const dayOf = (d: Date) => d.toISOString().slice(0, 10);

/** Adds the numbers of each row to the group it belongs to. */
const groupSum = <T extends Record<string, unknown>, K extends string>(
  rows: { key: string; info: T; sums: Record<K, number> }[],
) => {
  const groups = new Map<string, T & Record<K, number>>();
  for (const { key, info, sums } of rows) {
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { ...info, ...sums });
      continue;
    }
    const values = group as Record<K, number>;
    for (const name of Object.keys(sums) as K[]) {
      values[name] = round2(values[name] + sums[name]);
    }
  }
  return [...groups.values()];
};

@Injectable()
export class PurchaseReportService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
  ) {}

  /** Purchases dated in the period; `paid` is what was paid for them to date. */
  async report(merchantId: string, userId: string, query: PurchaseReportDto) {
    const purchases = await this.load(merchantId, userId, query);
    const suppliers = groupSum(
      purchases.map((p) => ({
        key: p.supplier_id ?? '',
        info: {
          supplier_id: p.supplier_id,
          name: p.suppliers?.name ?? null,
        },
        sums: {
          purchase_count: 1,
          total: p.state.total,
          paid: p.state.paid,
          debt: p.state.debt,
        },
      })),
    ).sort((a, b) => b.total - a.total);
    const products = groupSum(
      purchases.flatMap((p) =>
        p.purchase_items.map((item) => ({
          key: item.product_id ?? `deleted:${item.product_name_snapshot}`,
          info: {
            product_id: item.product_id,
            name: item.products?.name ?? item.product_name_snapshot,
          },
          sums: { qty: item.qty, total: Number(item.subtotal) },
        })),
      ),
    ).sort((a, b) => b.total - a.total);
    const sum = (key: 'purchase_count' | 'total' | 'paid' | 'debt') =>
      round2(suppliers.reduce((a, s) => a + s[key], 0));
    return {
      date_from: query.date_from,
      date_to: query.date_to,
      totals: {
        purchase_count: sum('purchase_count'),
        total: sum('total'),
        paid: sum('paid'),
        debt: sum('debt'),
      },
      suppliers,
      products,
    };
  }

  /** The same purchases as spreadsheet rows, one per item. */
  async rows(merchantId: string, userId: string, query: PurchaseReportDto) {
    const purchases = await this.load(merchantId, userId, query);
    return purchases.flatMap((p) =>
      p.purchase_items.map((item) => ({
        Tanggal: dayOf(p.purchased_on),
        Outlet: p.outlets.name,
        Supplier: p.suppliers?.name ?? 'Tanpa supplier',
        'Nomor nota': p.invoice_no ?? '',
        Barang: item.product_name_snapshot,
        Jumlah: item.qty,
        'Harga per buah': round2(Number(item.subtotal) / item.qty),
        Subtotal: Number(item.subtotal),
        'Status pembelian': STATUS[p.state.status],
      })),
    );
  }

  /** The last prices paid for a product, newest first. */
  async priceHistory(merchantId: string, userId: string, productId: string) {
    const outlets = await readableOutlets(this.wallets, merchantId, userId);
    const items = await this.prisma.purchase_items.findMany({
      where: {
        product_id: productId,
        purchases: {
          merchant_id: merchantId,
          cancelled_at: null,
          ...(outlets !== 'all' && { outlet_id: { in: outlets } }),
        },
      },
      include: {
        purchases: {
          include: {
            suppliers: { select: { name: true } },
            outlets: { select: { name: true } },
          },
        },
      },
      orderBy: [
        { purchases: { purchased_on: 'desc' } },
        { purchases: { created_at: 'desc' } },
      ],
      take: HISTORY_SIZE,
    });
    return items.map(({ purchases: p, ...item }) => ({
      id: item.id,
      purchase_id: p.id,
      purchased_on: dayOf(p.purchased_on),
      supplier_name: p.suppliers?.name ?? null,
      outlet_name: p.outlets.name,
      qty: item.qty,
      unit_price: round2(Number(item.subtotal) / item.qty),
    }));
  }

  // shortcut: sums in memory, move to SQL when a period holds many thousands of
  // purchases.
  private async load(
    merchantId: string,
    userId: string,
    { date_from, date_to, outlet_id }: PurchaseReportDto,
  ) {
    if (date_from > date_to) {
      throw new BadRequestException('date_from cannot be after date_to');
    }
    const outlets = await readableOutlets(
      this.wallets,
      merchantId,
      userId,
      outlet_id,
    );
    const where: Prisma.purchasesWhereInput = {
      merchant_id: merchantId,
      cancelled_at: null,
      purchased_on: { gte: new Date(date_from), lte: new Date(date_to) },
      ...(outlets !== 'all' && { outlet_id: { in: outlets } }),
    };
    const purchases = await this.prisma.purchases.findMany({
      where,
      include: {
        suppliers: { select: { name: true } },
        outlets: { select: { name: true } },
        purchase_items: {
          include: { products: { select: { name: true } } },
          orderBy: { product_name_snapshot: 'asc' },
        },
        purchase_payments: {
          where: { wallet_entries: { reversed_by: { is: null } } },
          select: { wallet_entries: { select: { amount: true } } },
        },
      },
      orderBy: [{ purchased_on: 'asc' }, { created_at: 'asc' }],
    });
    return purchases.map((p) => ({
      ...p,
      state: purchaseState(
        p,
        round2(
          p.purchase_payments.reduce(
            (a, { wallet_entries: entry }) => a + Number(entry.amount),
            0,
          ),
        ),
      ),
    }));
  }
}
