import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaginationDto } from '../common/dto/pagination.dto';
import { businessDayKey, businessDayRange } from '../common/utils/business-day';
import { lockProducts } from '../common/utils/lock-products';
import { StockService } from '../stock/stock.service';
import { EntryReversalService } from '../wallets/entry-reversal.service';
import { WalletsService } from '../wallets/wallets.service';
import {
  CreatePurchaseDto,
  PayPurchaseDto,
  PurchasePaymentDto,
  PurchasesQueryDto,
  UnlinkedSpendingQueryDto,
  UpdatePurchaseDto,
} from './dto/purchase.dto';

// Stock, cost and debt are read after waiting for their lock, so they must not
// come from an older snapshot.
const TX = { timeout: 30000, isolationLevel: 'ReadCommitted' } as const;
const SPENDING_CHANGED =
  'Catatan belanja sudah dihubungkan atau dikoreksi. Muat ulang lalu coba lagi.';
const MAX_TOTAL = 999999999999;
const round2 = (n: number) => Math.round(n * 100) / 100;
const dayOf = (d: Date | null) => d && d.toISOString().slice(0, 10);

/** Weighted average cost; without earlier stock or cost, the purchase price. */
export const averageCost = (
  stock: number,
  cost: number,
  qty: number,
  subtotal: number,
) =>
  stock > 0 && cost > 0
    ? round2((stock * cost + subtotal) / (stock + qty))
    : round2(subtotal / qty);

/** Status of a purchase; `overdue` only while something is still owed. */
export const purchaseState = (
  p: { total: unknown; due_on: Date | null; cancelled_at: Date | null },
  paid: number,
) => {
  const debt = p.cancelled_at ? 0 : round2(Number(p.total) - paid);
  const due = dayOf(p.due_on);
  return {
    total: Number(p.total),
    paid,
    debt,
    status: p.cancelled_at
      ? 'cancelled'
      : debt <= 0
        ? 'paid'
        : paid > 0
          ? 'partial'
          : 'unpaid',
    is_overdue: debt > 0 && due !== null && due < businessDayKey(new Date()),
  };
};

@Injectable()
export class PurchasesService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
    private stock: StockService,
    private reversals: EntryReversalService,
  ) {}

  async findAll(merchantId: string, userId: string, query: PurchasesQueryDto) {
    const { page = 1, limit = 10, outlet_id, supplier_id, status } = query;
    // PermissionGuard cannot scope a list without an outlet, so it is done here.
    const scope = await this.wallets.outletsWith(
      'purchase.read',
      merchantId,
      userId,
    );
    if (outlet_id && scope !== 'all' && !scope.includes(outlet_id)) {
      throw new ForbiddenException('You do not have access to this outlet');
    }
    const outlets = outlet_id ? [outlet_id] : scope;
    if (outlets !== 'all' && !outlets.length) {
      return { data: [], meta: PaginationDto.calculateMeta(0, page, limit) };
    }

    const and = [Prisma.sql`p.merchant_id = ${merchantId}`];
    if (outlets !== 'all') {
      and.push(Prisma.sql`p.outlet_id IN (${Prisma.join(outlets)})`);
    }
    if (supplier_id) and.push(Prisma.sql`p.supplier_id = ${supplier_id}`);
    if (query.date_from) {
      and.push(Prisma.sql`p.purchased_on >= ${query.date_from}`);
    }
    if (query.date_to) {
      and.push(Prisma.sql`p.purchased_on <= ${query.date_to}`);
    }
    if (status) {
      and.push(
        status === 'cancelled'
          ? Prisma.sql`p.cancelled_at IS NOT NULL`
          : Prisma.sql`p.cancelled_at IS NULL`,
      );
    }
    if (status === 'overdue') {
      and.push(Prisma.sql`p.due_on < ${businessDayKey(new Date())}`);
    }
    const having =
      status === 'open' || status === 'overdue'
        ? Prisma.sql`HAVING paid < p.total`
        : status === 'paid'
          ? Prisma.sql`HAVING paid >= p.total`
          : Prisma.empty;
    const matching = Prisma.sql`
      SELECT p.id, p.total, p.purchased_on, p.created_at,
        COALESCE(SUM(IF(r.id IS NULL, e.amount, 0)), 0) AS paid
      FROM purchases p
      LEFT JOIN purchase_payments pp ON pp.purchase_id = p.id
      LEFT JOIN wallet_entries e ON e.id = pp.wallet_entry_id
      LEFT JOIN wallet_entries r ON r.reverses_entry_id = e.id
      WHERE ${Prisma.join(and, ' AND ')}
      GROUP BY p.id, p.total, p.purchased_on, p.created_at ${having}`;
    const [ids, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; paid: unknown }[]>`
        ${matching}
        ORDER BY p.purchased_on DESC, p.created_at DESC, p.id
        LIMIT ${limit} OFFSET ${query.skip}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS total FROM (${matching}) m`,
    ]);
    const found = await this.prisma.purchases.findMany({
      where: { id: { in: ids.map((row) => row.id) } },
      include: {
        suppliers: { select: { id: true, name: true } },
        outlets: { select: { id: true, name: true } },
        _count: { select: { purchase_items: true } },
      },
    });
    const byId = new Map(found.map((p) => [p.id, p]));
    return {
      data: ids.map((row) => {
        const p = byId.get(row.id)!;
        return {
          id: p.id,
          purchased_on: dayOf(p.purchased_on),
          due_on: dayOf(p.due_on),
          invoice_no: p.invoice_no,
          supplier: p.suppliers,
          outlet: p.outlets,
          item_count: p._count.purchase_items,
          ...purchaseState(p, Number(row.paid)),
        };
      }),
      meta: PaginationDto.calculateMeta(Number(total), page, limit),
    };
  }

  async findOne(id: string, merchantId: string) {
    const p = await this.prisma.purchases.findFirst({
      where: { id, merchant_id: merchantId },
      include: {
        suppliers: { select: { id: true, name: true, phone: true } },
        outlets: { select: { id: true, name: true } },
        purchase_items: { orderBy: { product_name_snapshot: 'asc' } },
        purchase_payments: {
          include: {
            wallet_entries: {
              include: {
                wallets: { select: { name: true } },
                reversed_by: { select: { id: true } },
              },
            },
          },
        },
      },
    });
    if (!p) throw new NotFoundException('Purchase not found');
    const payments = p.purchase_payments
      .map(({ wallet_entries: entry }) => ({
        entry_id: entry.id,
        wallet_id: entry.wallet_id,
        wallet_name: entry.wallets.name,
        amount: Number(entry.amount),
        occurred_at: entry.occurred_at,
        is_reversed: entry.reversed_by !== null,
      }))
      .sort((a, b) => a.occurred_at.getTime() - b.occurred_at.getTime());
    const paid = round2(
      payments.reduce((a, e) => a + (e.is_reversed ? 0 : e.amount), 0),
    );
    return {
      id: p.id,
      purchased_on: dayOf(p.purchased_on),
      due_on: dayOf(p.due_on),
      invoice_no: p.invoice_no,
      note: p.note,
      supplier: p.suppliers,
      outlet: p.outlets,
      ...purchaseState(p, paid),
      cancelled_at: p.cancelled_at,
      cancel_reason: p.cancel_reason,
      created_at: p.created_at,
      items: p.purchase_items.map((item) => ({
        id: item.id,
        product_id: item.product_id,
        product_name: item.product_name_snapshot,
        qty: item.qty,
        subtotal: Number(item.subtotal),
        stock_before: item.stock_before,
        cost_before: Number(item.cost_before),
        cost_after: Number(item.cost_after),
      })),
      payments,
    };
  }

  /** Current cost and the stock it averages over: that of every outlet. */
  async costBasis(merchantId: string, productId: string) {
    const product = await this.prisma.products.findFirst({
      where: { id: productId, merchant_id: merchantId },
      select: { cost: true },
    });
    if (!product) throw new NotFoundException('Product not found');
    const stock = await this.prisma.outlet_product_inventory.aggregate({
      where: { product_id: productId },
      _sum: { stock_qty: true },
    });
    return { cost: Number(product.cost), stock: stock._sum.stock_qty ?? 0 };
  }

  /**
   * Money recorded as spent on stock outside any purchase, so the same shopping
   * is linked instead of paid for twice.
   */
  async unlinkedSpending(
    merchantId: string,
    userId: string,
    query: UnlinkedSpendingQueryDto,
  ) {
    const { outlet_id, date_from, date_to } = query;
    const entries = await this.prisma.wallet_entries.findMany({
      where: {
        ...(await this.unlinkedIn(merchantId, userId, outlet_id)),
        occurred_at: {
          gte: businessDayRange(date_from).from,
          ...(date_to && { lt: businessDayRange(date_to).to }),
        },
      },
      include: { wallets: { select: { name: true } } },
      orderBy: { occurred_at: 'desc' },
      take: 50,
    });
    return entries.map((entry) => ({
      id: entry.id,
      wallet_name: entry.wallets.name,
      amount: Number(entry.amount),
      note: entry.note,
      occurred_at: entry.occurred_at,
    }));
  }

  /** Stock spending the user may link to a purchase of the outlet. */
  private async unlinkedIn(
    merchantId: string,
    userId: string,
    outletId: string,
  ) {
    const scope = await this.wallets.outletsWith(
      'purchase.create',
      merchantId,
      userId,
    );
    if (scope !== 'all' && !scope.includes(outletId)) {
      throw new ForbiddenException('You do not have access to this outlet');
    }
    return {
      merchant_id: merchantId,
      category: 'belanja_stok',
      reverses_entry_id: null,
      reversed_by: { is: null },
      purchase_payment: { is: null },
      // Shared wallets carry no outlet; only an owner sees those.
      OR: [
        { outlet_id: outletId },
        ...(scope === 'all' ? [{ outlet_id: null }] : []),
      ],
    } satisfies Prisma.wallet_entriesWhereInput;
  }

  private async prepareSpending(
    merchantId: string,
    userId: string,
    outletId: string,
    entryIds: string[],
  ) {
    const where = {
      ...(await this.unlinkedIn(merchantId, userId, outletId)),
      id: { in: entryIds },
    };
    const entries = await this.prisma.wallet_entries.findMany({
      where,
      include: { wallets: { select: { id: true, type: true } } },
    });
    if (entries.length !== entryIds.length) {
      throw new ConflictException(SPENDING_CHANGED);
    }
    return {
      where,
      ids: entryIds,
      wallets: entries.map((entry) => entry.wallets),
      amount: round2(entries.reduce((a, e) => a + Number(e.amount), 0)),
    };
  }

  /** Links the entries; their wallets are locked, so no correction slips in. */
  private async link(
    tx: Prisma.TransactionClient,
    purchaseId: string,
    spending: Awaited<ReturnType<PurchasesService['prepareSpending']>>,
    userId: string,
  ) {
    const free = await tx.wallet_entries.count({ where: spending.where });
    if (free !== spending.ids.length) {
      throw new ConflictException(SPENDING_CHANGED);
    }
    await tx.purchase_payments.createMany({
      data: spending.ids.map((id) => ({
        wallet_entry_id: id,
        purchase_id: purchaseId,
        created_by: userId,
      })),
    });
  }

  /** Goods received: stock, cost and, when paid now, money change together. */
  async create(merchantId: string, userId: string, dto: CreatePurchaseDto) {
    const total = round2(dto.items.reduce((a, i) => a + i.subtotal, 0));
    const replay = await this.findReplay(merchantId, dto, total);
    if (replay) return replay;

    if (total <= 0 || total > MAX_TOTAL) {
      throw new BadRequestException('Total pembelian tidak valid');
    }
    if (dto.purchased_on > businessDayKey(new Date())) {
      throw new BadRequestException('purchased_on cannot be in the future');
    }
    if (dto.due_on && dto.due_on < dto.purchased_on) {
      throw new BadRequestException('due_on cannot be before purchased_on');
    }
    const spending = dto.entry_ids?.length
      ? await this.prepareSpending(
          merchantId,
          userId,
          dto.outlet_id,
          dto.entry_ids,
        )
      : null;
    const paid = round2((dto.payment?.amount ?? 0) + (spending?.amount ?? 0));
    if (paid > total) {
      throw new BadRequestException('Pembayaran melebihi total pembelian');
    }
    if (paid < total && !dto.supplier_id) {
      throw new BadRequestException(
        'Pilih supplier untuk pembelian yang belum lunas',
      );
    }
    const outlet = await this.prisma.outlets.findFirst({
      where: { id: dto.outlet_id, merchant_id: merchantId },
      select: { id: true },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
    if (dto.supplier_id) {
      await this.assertSupplier(dto.supplier_id, merchantId);
    }
    const ids = dto.items.map((item) => item.product_id);
    const products = await this.prisma.products.findMany({
      where: { id: { in: ids }, merchant_id: merchantId },
      select: { id: true, min_stock: true },
    });
    if (products.length !== ids.length) {
      throw new NotFoundException('Product not found');
    }
    const payment = dto.payment
      ? await this.preparePayment(merchantId, userId, dto.payment)
      : null;

    await this.stock.ensureInventory(
      merchantId,
      dto.outlet_id,
      products,
      userId,
    );

    try {
      const { id, money } = await this.prisma.$transaction(async (tx) => {
        await this.wallets.lockWallets(tx, [
          ...(payment ? [payment.wallet] : []),
          ...(spending?.wallets ?? []),
        ]);
        const purchase = await tx.purchases.create({
          data: {
            merchant_id: merchantId,
            outlet_id: dto.outlet_id,
            supplier_id: dto.supplier_id ?? null,
            purchased_on: new Date(dto.purchased_on),
            due_on: dto.due_on && paid < total ? new Date(dto.due_on) : null,
            invoice_no: dto.invoice_no?.trim() || null,
            note: dto.note?.trim() || null,
            total,
            client_ref: dto.client_ref,
            created_by: userId,
            updated_by: userId,
          },
        });
        const money = payment
          ? await this.pay(tx, purchase, payment, userId)
          : null;
        if (spending) await this.link(tx, purchase.id, spending, userId);
        await this.receive(tx, purchase, dto.items, userId);
        return { id: purchase.id, money };
      }, TX);
      return this.paidResult(id, merchantId, money);
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        // The same request won the race.
        const winner = await this.findReplay(merchantId, dto, total);
        if (winner) return winner;
      }
      throw error;
    }
  }

  /** Pays all or part of what is still owed. */
  async payDebt(
    id: string,
    merchantId: string,
    userId: string,
    dto: PayPurchaseDto,
  ) {
    const payment = await this.preparePayment(merchantId, userId, dto);
    const money = await this.prisma.$transaction(async (tx) => {
      await this.wallets.lockWallets(tx, [payment.wallet]);
      const purchase = await this.lockPurchase(tx, id, merchantId);
      const replay = await tx.wallet_entries.findFirst({
        where: { merchant_id: merchantId, client_ref: dto.client_ref },
        include: { purchase_payment: true },
      });
      if (replay) {
        if (
          replay.purchase_payment?.purchase_id !== id ||
          replay.wallet_id !== dto.wallet_id ||
          Number(replay.amount) !== dto.amount
        ) {
          throw new ConflictException('client_ref has already been used');
        }
        return this.wallets.movementResult(tx, dto.wallet_id, replay);
      }
      await this.assertWithinDebt(tx, purchase, dto.amount);
      return this.pay(tx, purchase, payment, userId, dto.client_ref);
    }, TX);
    return this.paidResult(id, merchantId, money);
  }

  /** Counts stock spending already in the ledger as payment of the debt. */
  async linkSpending(
    id: string,
    merchantId: string,
    userId: string,
    entryIds: string[],
  ) {
    const purchase = await this.prisma.purchases.findFirst({
      where: { id, merchant_id: merchantId },
      include: { purchase_payments: { select: { wallet_entry_id: true } } },
    });
    if (!purchase) throw new NotFoundException('Purchase not found');
    // A retry after a lost answer finds its entries linked already.
    const linked = new Set(
      purchase.purchase_payments.map((p) => p.wallet_entry_id),
    );
    const ids = entryIds.filter((entryId) => !linked.has(entryId));
    if (ids.length) {
      const spending = await this.prepareSpending(
        merchantId,
        userId,
        purchase.outlet_id,
        ids,
      );
      await this.prisma.$transaction(async (tx) => {
        await this.wallets.lockWallets(tx, spending.wallets);
        const locked = await this.lockPurchase(tx, id, merchantId);
        await this.assertWithinDebt(tx, locked, spending.amount);
        await this.link(tx, id, spending, userId);
      }, TX);
    }
    return this.findOne(id, merchantId);
  }

  private async assertWithinDebt(
    tx: Prisma.TransactionClient,
    purchase: { id: string; total: unknown; cancelled_at: Date | null },
    amount: number,
  ) {
    if (purchase.cancelled_at) {
      throw new BadRequestException('Pembelian sudah dibatalkan');
    }
    const payments = await this.standingPayments(tx, purchase.id);
    const paid = payments.reduce((a, e) => a + Number(e.amount), 0);
    const debt = round2(Number(purchase.total) - paid);
    if (amount > debt) {
      throw new BadRequestException(`Pembayaran melebihi sisa utang (${debt})`);
    }
  }

  /** Corrects what was typed wrong; the goods and payments stay as they are. */
  async update(
    id: string,
    merchantId: string,
    userId: string,
    dto: UpdatePurchaseDto,
  ) {
    const costKept = await this.prisma.$transaction(async (tx) => {
      const purchase = await this.lockPurchase(tx, id, merchantId);
      if (purchase.cancelled_at) {
        throw new BadRequestException('Pembelian sudah dibatalkan');
      }
      if (dto.due_on && dto.due_on < dayOf(purchase.purchased_on)!) {
        throw new BadRequestException('due_on cannot be before purchased_on');
      }
      if (dto.supplier_id && dto.supplier_id !== purchase.supplier_id) {
        await this.assertSupplier(dto.supplier_id, merchantId);
      }

      const items = await tx.purchase_items.findMany({
        where: { purchase_id: id },
      });
      const prices = new Map(dto.items?.map((i) => [i.id, i.subtotal]));
      const changed = items.flatMap((item) => {
        const subtotal = prices.get(item.id);
        prices.delete(item.id);
        return subtotal === undefined || subtotal === Number(item.subtotal)
          ? []
          : [{ ...item, subtotal }];
      });
      if (prices.size) throw new NotFoundException('Purchase item not found');
      const newPrice = new Map(changed.map((i) => [i.id, i.subtotal]));
      const total = round2(
        items.reduce(
          (a, i) => a + (newPrice.get(i.id) ?? Number(i.subtotal)),
          0,
        ),
      );
      if (total <= 0 || total > MAX_TOTAL) {
        throw new BadRequestException('Total pembelian tidak valid');
      }
      const payments = await this.standingPayments(tx, id);
      const paid = round2(payments.reduce((a, e) => a + Number(e.amount), 0));
      if (changed.length && total < paid) {
        throw new BadRequestException(
          `Total baru di bawah yang sudah dibayar (${paid}). Koreksi pembayarannya dulu.`,
        );
      }
      const supplierId =
        dto.supplier_id === undefined ? purchase.supplier_id : dto.supplier_id;
      // A corrected payment may already have left a debt without supplier.
      if (
        !supplierId &&
        paid < total &&
        (purchase.supplier_id || total > Number(purchase.total))
      ) {
        throw new BadRequestException(
          'Pilih supplier untuk pembelian yang belum lunas',
        );
      }

      const kept = await this.reprice(tx, changed, userId);
      await tx.purchases.update({
        where: { id },
        data: {
          supplier_id: supplierId,
          total,
          ...(dto.due_on !== undefined && {
            due_on: dto.due_on && new Date(dto.due_on),
          }),
          ...(dto.invoice_no !== undefined && {
            invoice_no: dto.invoice_no?.trim() || null,
          }),
          ...(dto.note !== undefined && { note: dto.note?.trim() || null }),
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      return kept;
    }, TX);
    return { ...(await this.findOne(id, merchantId)), cost_kept: costKept };
  }

  /** New line prices; the cost follows where nothing else changed it since. */
  private async reprice(
    tx: Prisma.TransactionClient,
    items: {
      id: string;
      product_id: string | null;
      qty: number;
      subtotal: number;
      stock_before: number;
      cost_before: unknown;
      cost_after: unknown;
    }[],
    userId: string,
  ) {
    const ids = items.flatMap((item) => item.product_id ?? []);
    if (ids.length) await lockProducts(tx, ids, 'UPDATE');
    const products = await tx.products.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, cost: true },
    });
    const productById = new Map(products.map((p) => [p.id, p]));

    const costKept: string[] = [];
    for (const item of items) {
      const cost = averageCost(
        item.stock_before,
        Number(item.cost_before),
        item.qty,
        item.subtotal,
      );
      const product = productById.get(item.product_id ?? '');
      const follows = Number(product?.cost) === Number(item.cost_after);
      if (product && !follows) costKept.push(product.name);
      await tx.purchase_items.update({
        where: { id: item.id },
        data: {
          subtotal: item.subtotal,
          ...(follows && { cost_after: cost }),
        },
      });
      if (product && follows) {
        await tx.products.update({
          where: { id: product.id },
          data: { cost, updated_by: userId, updated_at: new Date() },
        });
      }
    }
    return costKept;
  }

  private async assertSupplier(id: string, merchantId: string) {
    const supplier = await this.prisma.suppliers.findFirst({
      where: { id, merchant_id: merchantId },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');
    if (!supplier.is_active) {
      throw new BadRequestException('Supplier sudah nonaktif');
    }
  }

  /** Undoes a purchase recorded by mistake; the purchase itself stays listed. */
  async cancel(id: string, merchantId: string, userId: string, reason: string) {
    if (!reason.trim()) throw new BadRequestException('Reason is required');
    const payments = await this.standingPayments(this.prisma, id, merchantId);
    const wallets = payments.length
      ? await this.reversals.reversibleWallets(
          payments,
          merchantId,
          await this.wallets.outletsWith('wallet.manage', merchantId, userId),
        )
      : [];

    const costKept = await this.prisma.$transaction(async (tx) => {
      const openSessions = await this.wallets.lockWallets(tx, wallets);
      const purchase = await this.lockPurchase(tx, id, merchantId);
      if (purchase.cancelled_at) {
        throw new ConflictException('Pembelian sudah dibatalkan');
      }
      // A payment made or corrected since the wallets were chosen.
      const now = await this.standingPayments(tx, id);
      const known = new Set(payments.map((e) => e.id));
      if (now.length !== known.size || now.some((e) => !known.has(e.id))) {
        throw new ConflictException(
          'Pembayaran baru saja berubah. Muat ulang lalu coba lagi.',
        );
      }
      await this.reversals.reverseLocked(
        tx,
        payments,
        wallets,
        openSessions,
        userId,
        `Batal pembelian #${id.slice(0, 8).toUpperCase()}`,
      );
      const kept = await this.giveBack(tx, purchase, userId);
      await tx.purchases.update({
        where: { id },
        data: {
          cancelled_at: new Date(),
          cancelled_by: userId,
          cancel_reason: reason.trim(),
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      return kept;
    }, TX);
    return {
      ...(await this.findOne(id, merchantId)),
      // Products whose cost changed since, left for the user to check.
      cost_kept: costKept,
    };
  }

  /** Takes the goods out again and restores the cost where nothing changed it. */
  private async giveBack(
    tx: Prisma.TransactionClient,
    purchase: { id: string; merchant_id: string; outlet_id: string },
    userId: string,
  ) {
    const items = (
      await tx.purchase_items.findMany({ where: { purchase_id: purchase.id } })
    ).flatMap((item) =>
      // A deleted product has no stock left to correct.
      item.product_id ? [{ ...item, product_id: item.product_id }] : [],
    );
    const ids = items.map((item) => item.product_id);
    await lockProducts(tx, ids, 'UPDATE');
    const inventory = await tx.outlet_product_inventory.findMany({
      where: { outlet_id: purchase.outlet_id, product_id: { in: ids } },
      select: { product_id: true, stock_qty: true },
    });
    const stockById = new Map(
      inventory.map((i) => [i.product_id, i.stock_qty]),
    );
    const short = items.filter(
      (item) => (stockById.get(item.product_id) ?? 0) < item.qty,
    );
    if (short.length) {
      const names = short.map((item) => item.product_name_snapshot).join(', ');
      throw new BadRequestException(
        `Stok tidak cukup untuk dibatalkan: ${names}. Barangnya sudah terjual atau berkurang.`,
      );
    }
    const products = await tx.products.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, cost: true },
    });
    const productById = new Map(products.map((p) => [p.id, p]));

    const costKept: string[] = [];
    for (const item of items.sort((a, b) =>
      a.product_id < b.product_id ? -1 : 1,
    )) {
      const product = productById.get(item.product_id)!;
      const [before, after] = [item.cost_before, item.cost_after].map(Number);
      if (before !== after) {
        if (Number(product.cost) === after) {
          await tx.products.update({
            where: { id: product.id },
            data: {
              cost: before,
              updated_by: userId,
              updated_at: new Date(),
            },
          });
        } else {
          costKept.push(product.name);
        }
      }
      await this.moveStock(tx, purchase, item.product_id, -item.qty, userId);
    }
    return costKept;
  }

  private async lockPurchase(
    tx: Prisma.TransactionClient,
    id: string,
    merchantId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM purchases WHERE id = ${id} FOR UPDATE`;
    const purchase = await tx.purchases.findFirst({
      where: { id, merchant_id: merchantId },
    });
    if (!purchase) throw new NotFoundException('Purchase not found');
    return purchase;
  }

  /** Ledger entries that paid the purchase and were not corrected. */
  private standingPayments(
    tx: Prisma.TransactionClient,
    purchaseId: string,
    merchantId?: string,
  ) {
    return tx.wallet_entries.findMany({
      where: {
        merchant_id: merchantId,
        purchase_payment: { purchase_id: purchaseId },
        reversed_by: { is: null },
      },
    });
  }

  private async paidResult(
    id: string,
    merchantId: string,
    money: { balance: number; negative: boolean } | null,
  ) {
    return {
      ...(await this.findOne(id, merchantId)),
      // The wallet after paying, so the app can warn about a negative one.
      wallet_balance: money?.balance ?? null,
      wallet_negative: money?.negative ?? false,
    };
  }

  private async findReplay(
    merchantId: string,
    dto: CreatePurchaseDto,
    total: number,
  ) {
    const found = await this.prisma.purchases.findFirst({
      where: { merchant_id: merchantId, client_ref: dto.client_ref },
    });
    if (!found) return null;
    if (found.outlet_id !== dto.outlet_id || Number(found.total) !== total) {
      throw new ConflictException('client_ref has already been used');
    }
    return this.findOne(found.id, merchantId);
  }

  private async preparePayment(
    merchantId: string,
    userId: string,
    dto: PurchasePaymentDto,
  ) {
    const scope = await this.wallets.outletsWith(
      'wallet.create',
      merchantId,
      userId,
    );
    const wallet = await this.wallets.getScopedWallet(
      dto.wallet_id,
      merchantId,
      scope,
    );
    const occurredAt = this.wallets.parseBackdate([wallet], dto.occurred_at);
    return { wallet, amount: dto.amount, occurredAt };
  }

  /** Takes the money out of a locked wallet and links it to the purchase. */
  private async pay(
    tx: Prisma.TransactionClient,
    purchase: { id: string; merchant_id: string; outlet_id: string },
    payment: Awaited<ReturnType<PurchasesService['preparePayment']>>,
    userId: string,
    clientRef?: string,
  ) {
    const { wallet, amount, occurredAt } = payment;
    await this.wallets.assertNotBeforeCount(tx, [wallet], occurredAt);
    const entry = (await this.wallets.recordEntry(tx, {
      merchantId: purchase.merchant_id,
      walletId: wallet.id,
      outletId: purchase.outlet_id,
      direction: 'out',
      amount,
      category: 'belanja_stok',
      note: `Pembelian #${purchase.id.slice(0, 8).toUpperCase()}`,
      userId,
      occurredAt,
      clientRef,
    }))!;
    await this.wallets.auditSessionEntry(tx, entry, userId);
    await tx.purchase_payments.create({
      data: {
        wallet_entry_id: entry.id,
        purchase_id: purchase.id,
        created_by: userId,
      },
    });
    return this.wallets.movementResult(tx, wallet.id, entry);
  }

  private async receive(
    tx: Prisma.TransactionClient,
    purchase: { id: string; merchant_id: string; outlet_id: string },
    items: CreatePurchaseDto['items'],
    userId: string,
  ) {
    const ids = items.map((item) => item.product_id);
    // Holds back every other stock change of these products, at any outlet.
    await lockProducts(tx, ids, 'UPDATE');
    const products = await tx.products.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, cost: true },
    });
    const productById = new Map(products.map((p) => [p.id, p]));
    // One cost for the whole merchant, so all outlets' stock counts.
    const stocks = await tx.outlet_product_inventory.groupBy({
      by: ['product_id'],
      where: { product_id: { in: ids } },
      _sum: { stock_qty: true },
    });
    const stockById = new Map(
      stocks.map((s) => [s.product_id, s._sum.stock_qty ?? 0]),
    );

    for (const item of [...items].sort((a, b) =>
      a.product_id < b.product_id ? -1 : 1,
    )) {
      const product = productById.get(item.product_id);
      if (!product) throw new NotFoundException('Product not found');
      const stockBefore = stockById.get(item.product_id) ?? 0;
      const costBefore = Number(product.cost);
      const costAfter = averageCost(
        stockBefore,
        costBefore,
        item.qty,
        item.subtotal,
      );
      await tx.purchase_items.create({
        data: {
          purchase_id: purchase.id,
          product_id: item.product_id,
          product_name_snapshot: product.name,
          qty: item.qty,
          subtotal: item.subtotal,
          stock_before: stockBefore,
          cost_before: costBefore,
          cost_after: costAfter,
        },
      });
      if (costAfter !== costBefore) {
        await tx.products.update({
          where: { id: item.product_id },
          data: {
            cost: costAfter,
            updated_by: userId,
            updated_at: new Date(),
          },
        });
      }
      await this.moveStock(tx, purchase, item.product_id, item.qty, userId);
    }
  }

  private async moveStock(
    tx: Prisma.TransactionClient,
    purchase: { id: string; merchant_id: string; outlet_id: string },
    productId: string,
    change: number,
    userId: string,
  ) {
    const inventory = await tx.outlet_product_inventory.update({
      where: {
        outlet_id_product_id: {
          outlet_id: purchase.outlet_id,
          product_id: productId,
        },
      },
      data: {
        stock_qty: { increment: change },
        updated_by: userId,
        updated_at: new Date(),
      },
    });
    await tx.inventory_movements.create({
      data: {
        merchant_id: purchase.merchant_id,
        outlet_id: purchase.outlet_id,
        product_id: productId,
        change_qty: change,
        stock_after: inventory.stock_qty,
        reason: change > 0 ? 'purchase' : 'purchase_cancel',
        ref_type: 'purchase',
        ref_id: purchase.id,
        created_by: userId,
        updated_by: userId,
      },
    });
  }
}
