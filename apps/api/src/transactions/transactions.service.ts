import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { CancelTransactionDto } from './dto/cancel-transaction.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { lockProducts } from '../common/utils/lock-products';
import { WalletsService } from '../wallets/wallets.service';
import { UpdateTransactionStatusDto } from './dto/update-transaction-status.dto';

// A type alias (not an interface) so it is assignable to Prisma's Json input.
type ItemOptionSnapshot = {
  option_id: string;
  group_name: string;
  name: string;
  price_delta: number;
};

const PERMISSION_DISCOUNT = 'transaction.discount';
const PERMISSION_CANCEL_APPROVE = 'transaction.cancel_approve';

const PIN_MAX_FAILURES = 5;
const PIN_LOCK_MS = 5 * 60 * 1000;

const ORDER_SOURCE_POS = 'pos';
const ORDER_SOURCE_CUSTOMER = 'customer_catalog';

const ORDER_STATUS_PENDING = 'menunggu_konfirmasi';
const ORDER_STATUS_ACCEPTED = 'diterima';
const ORDER_STATUS_PROCESSING = 'diproses';
const ORDER_STATUS_SERVED = 'sampai';
const ORDER_STATUS_COMPLETED = 'selesai';

const ORDER_STATUS_TRANSITIONS: Record<string, string | null> = {
  [ORDER_STATUS_PENDING]: ORDER_STATUS_ACCEPTED,
  [ORDER_STATUS_ACCEPTED]: ORDER_STATUS_PROCESSING,
  [ORDER_STATUS_PROCESSING]: ORDER_STATUS_SERVED,
  [ORDER_STATUS_SERVED]: ORDER_STATUS_COMPLETED,
  [ORDER_STATUS_COMPLETED]: null,
};

@Injectable()
export class TransactionsService {
  // shortcut: failed-PIN counters live in process memory, so they reset on restart and are
  // not shared across instances; move to Redis/DB if the API runs on several nodes.
  private readonly pinFailures = new Map<
    string,
    { count: number; lockedUntil: number }
  >();

  constructor(
    private prisma: PrismaService,
    private walletsService: WalletsService,
  ) {}

  async findAll(
    merchantId: string,
    userId: string,
    outletId?: string,
    is_cancelled?: boolean,
    pagination: PaginationDto = new PaginationDto(),
    orderStatus?: string,
    orderSource?: string,
    tableId?: string,
    search?: string,
    paymentMethod?: string,
    startDate?: string,
    endDate?: string,
  ) {
    const allowedOutletIds = await this.getAllowedOutletIds(userId, merchantId);

    if (outletId) {
      await this.assertOutletBelongsToMerchant(outletId, merchantId);
      if (!allowedOutletIds.includes(outletId)) {
        throw new ForbiddenException('You do not have access to this outlet');
      }
    }

    const { page = 1, limit = 10 } = pagination;
    const orderStatuses = orderStatus
      ? orderStatus
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const parseBound = (raw: string | undefined, endOfDay: boolean) => {
      if (!raw) return undefined;
      const d =
        raw.length === 10
          ? new Date(`${raw}${endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}`)
          : new Date(raw);
      return Number.isNaN(d.getTime()) ? undefined : d;
    };
    const gte = parseBound(startDate, false);
    const lte = parseBound(endDate, true);

    const where = {
      outlet_id: outletId ? outletId : { in: allowedOutletIds },
      ...(is_cancelled !== undefined && { is_cancelled }),
      ...(orderStatuses.length === 1 && { order_status: orderStatuses[0] }),
      ...(orderStatuses.length > 1 && { order_status: { in: orderStatuses } }),
      ...(orderSource && { order_source: orderSource }),
      ...(tableId && { table_id: tableId }),
      ...(paymentMethod && { payment_method: paymentMethod }),
      ...((gte || lte) && {
        created_at: {
          ...(gte && { gte }),
          ...(lte && { lte }),
        },
      }),
      ...(search && {
        OR: [
          { id: { contains: search } },
          { customer_name_snapshot: { contains: search } },
        ],
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.transactions.findMany({
        where,
        include: {
          transaction_items: true,
          outlets: true,
          users: true,
          cashier: true,
          store_tables: true,
          customer_sessions: true,
        },
        orderBy: { created_at: 'desc' },
        skip: pagination.skip,
        take: limit,
      }),
      this.prisma.transactions.count({ where }),
    ]);

    return { data, meta: PaginationDto.calculateMeta(total, page, limit) };
  }

  async findOne(id: string, merchantId: string, userId: string) {
    const allowedOutletIds = await this.getAllowedOutletIds(userId, merchantId);
    const transaction = await this.prisma.transactions.findFirst({
      where: {
        id,
        outlet_id: { in: allowedOutletIds },
      },
      include: {
        transaction_items: true,
        outlets: true,
        users: true,
        cashier: true,
        store_tables: true,
        customer_sessions: true,
      },
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }

    return transaction;
  }

  async create(dto: CreateTransactionDto, merchantId: string, userId: string) {
    const clientRef = dto.client_ref;
    if (!clientRef) {
      return this.createPosTransaction(dto, merchantId, userId);
    }

    // Matching on the creator keeps the replay inside the caller's tenant and access.
    const findExisting = () =>
      this.prisma.transactions.findFirst({
        where: {
          client_ref: clientRef,
          outlet_id: dto.outlet_id,
          user_id: userId,
        },
        include: { transaction_items: true, store_tables: true },
      });

    // Before any validation: a retry must succeed even if stock or the drawer changed since.
    const existing = await findExisting();
    if (existing) return existing;

    try {
      return await this.createPosTransaction(dto, merchantId, userId);
    } catch (error) {
      // A concurrent request with the same ref may have committed first.
      const winner = await findExisting();
      if (winner) return winner;
      if ((error as { code?: string })?.code === 'P2002') {
        throw new ConflictException('client_ref has already been used');
      }
      throw error;
    }
  }

  async createCatalogOrder(dto: CreateTransactionDto, merchantId: string) {
    const session = await this.prisma.customer_sessions.findFirst({
      where: {
        id: dto.customer_session_id,
        merchant_id: merchantId,
        outlet_id: dto.outlet_id,
        status: { in: ['active', 'ordered'] },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Customer session is not valid');
    }

    if (session.expires_at <= new Date()) {
      throw new UnauthorizedException('Customer session has expired');
    }

    const tableId = dto.table_id ?? session.selected_table_id ?? undefined;
    if (!tableId) {
      throw new BadRequestException('Table is required to place an order');
    }
    await this.assertTableBelongsToOutlet(tableId, dto.outlet_id, merchantId);

    const orderDto: CreateTransactionDto = {
      ...dto,
      table_id: tableId,
      order_source: ORDER_SOURCE_CUSTOMER,
      order_status: ORDER_STATUS_PENDING,
      payment_method: 'pending',
      is_offline: false,
      customer_name_snapshot:
        dto.customer_name_snapshot ?? session.customer_name,
      customer_phone_snapshot:
        dto.customer_phone_snapshot ?? session.customer_phone ?? undefined,
    };

    const prepared = await this.prepareTransactionPayload(
      orderDto,
      merchantId,
      undefined,
      false,
    );

    const result = await this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transactions.create({
        data: {
          outlet_id: orderDto.outlet_id,
          user_id: null,
          cashier_id: null,
          payment_method: 'pending',
          total_amount: prepared.totalAmount,
          cash_received: null,
          change_amount: null,
          order_source: ORDER_SOURCE_CUSTOMER,
          order_status: ORDER_STATUS_PENDING,
          customer_session_id: session.id,
          table_id: tableId,
          customer_name_snapshot: orderDto.customer_name_snapshot,
          customer_phone_snapshot: orderDto.customer_phone_snapshot ?? null,
          ordered_at: new Date(),
          is_offline: false,
          device_id: orderDto.device_id ?? null,
        },
      });

      await lockProducts(
        tx,
        prepared.itemsData.map((item) => item.product_id),
      );
      await tx.transaction_items.createMany({
        data: prepared.itemsData.map((item) => ({
          transaction_id: transaction.id,
          product_id: item.product_id,
          product_name_snapshot: item.product_name_snapshot,
          price_snapshot: item.price_snapshot,
          cost_snapshot: item.cost_snapshot,
          options_snapshot: item.options_snapshot ?? undefined,
          qty: item.qty,
          subtotal: item.subtotal,
          customer_note: item.customer_note ?? null,
        })),
      });

      await tx.customer_sessions.update({
        where: { id: session.id },
        data: {
          selected_table_id: tableId,
          status: 'ordered',
          updated_at: new Date(),
        },
      });

      return transaction;
    });

    return this.prisma.transactions.findFirst({
      where: { id: result.id },
      include: {
        transaction_items: true,
        store_tables: true,
        customer_sessions: true,
      },
    });
  }

  async addItemsToCatalogOrder(
    transactionId: string,
    items: CreateTransactionDto['items'],
    merchantId: string,
  ) {
    const transaction = await this.prisma.transactions.findFirst({
      where: { id: transactionId },
    });

    if (!transaction) {
      throw new NotFoundException(
        `Transaction with ID ${transactionId} not found`,
      );
    }

    if (transaction.is_cancelled) {
      throw new BadRequestException(
        'Cannot add items to a cancelled transaction',
      );
    }

    if (transaction.order_status === ORDER_STATUS_COMPLETED) {
      throw new BadRequestException(
        'Cannot add items to a completed transaction',
      );
    }

    if (transaction.payment_method !== 'pending') {
      throw new BadRequestException(
        'Cannot add items to a transaction that has already been paid',
      );
    }

    const prepared = await this.prepareTransactionPayload(
      { outlet_id: transaction.outlet_id, items },
      merchantId,
      undefined,
      false,
    );

    // A percent discount covers the whole order; a fixed amount stays as agreed.
    const { discountAmount } =
      transaction.discount_type === 'percent'
        ? this.computeDiscount(
            prepared.totalAmount,
            'percent',
            Number(transaction.discount_value),
          )
        : { discountAmount: 0 };

    const result = await this.prisma.$transaction(async (tx) => {
      await lockProducts(
        tx,
        prepared.itemsData.map((item) => item.product_id),
      );
      await tx.transaction_items.createMany({
        data: prepared.itemsData.map((item) => ({
          transaction_id: transaction.id,
          product_id: item.product_id,
          product_name_snapshot: item.product_name_snapshot,
          price_snapshot: item.price_snapshot,
          cost_snapshot: item.cost_snapshot,
          options_snapshot: item.options_snapshot ?? undefined,
          qty: item.qty,
          subtotal: item.subtotal,
          customer_note: item.customer_note
            ? `Tambahan - ${item.customer_note}`
            : 'Tambahan',
        })),
      });

      return tx.transactions.update({
        where: { id: transaction.id },
        data: {
          total_amount: {
            increment: Number(
              (prepared.totalAmount - discountAmount).toFixed(2),
            ),
          },
          discount_amount: { increment: discountAmount },
          updated_at: new Date(),
        },
      });
    });

    return this.prisma.transactions.findFirst({
      where: { id: result.id },
      include: {
        transaction_items: true,
        store_tables: true,
        customer_sessions: true,
      },
    });
  }

  async updateStatus(
    id: string,
    dto: UpdateTransactionStatusDto,
    merchantId: string,
    userId: string,
  ) {
    const transaction = await this.findOne(id, merchantId, userId);

    if (transaction.is_cancelled) {
      throw new BadRequestException('Cancelled transaction cannot be updated');
    }

    let nextExpected = ORDER_STATUS_TRANSITIONS[transaction.order_status];
    // Without tracking there are no middle steps: a confirmed order closes once paid.
    if (
      transaction.outlets?.order_tracking_enabled === false &&
      nextExpected &&
      transaction.order_status !== ORDER_STATUS_PENDING
    ) {
      nextExpected =
        transaction.payment_method === 'pending'
          ? null
          : ORDER_STATUS_COMPLETED;
    }
    if (!nextExpected || dto.order_status !== nextExpected) {
      throw new BadRequestException(
        `Invalid status transition from ${transaction.order_status} to ${dto.order_status}`,
      );
    }

    const data: Record<string, any> = {
      order_status: dto.order_status,
      updated_by: userId,
      updated_at: new Date(),
    };

    if (dto.order_status === ORDER_STATUS_ACCEPTED)
      data.accepted_at = new Date();
    if (dto.order_status === ORDER_STATUS_PROCESSING)
      data.processed_at = new Date();
    if (dto.order_status === ORDER_STATUS_SERVED) data.served_at = new Date();
    if (dto.order_status === ORDER_STATUS_COMPLETED)
      data.completed_at = new Date();

    const updated = await this.prisma.transactions.update({
      where: { id: transaction.id },
      data,
      include: {
        transaction_items: true,
        store_tables: true,
        customer_sessions: true,
      },
    });

    if (
      dto.order_status === ORDER_STATUS_COMPLETED &&
      transaction.customer_session_id
    ) {
      await this.prisma.customer_sessions.update({
        where: { id: transaction.customer_session_id },
        data: { status: 'closed', updated_at: new Date() },
      });
    }

    return updated;
  }

  async cancel(
    id: string,
    merchantId: string,
    userId: string,
    dto: CancelTransactionDto,
  ) {
    const allowedOutletIds = await this.getAllowedOutletIds(userId, merchantId);
    const transaction = await this.prisma.transactions.findFirst({
      where: {
        id,
        outlet_id: { in: allowedOutletIds },
      },
      include: {
        transaction_items: true,
      },
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }

    if (transaction.is_cancelled) {
      throw new BadRequestException('Transaction is already cancelled');
    }

    const approvedBy = await this.resolveCancelApprover(
      userId,
      transaction.outlet_id,
      merchantId,
      dto.approver_pin,
    );
    await this.prisma.$transaction(async (tx) => {
      // Locks the drawer before the claim, the same order payTransaction uses.
      const refund =
        transaction.payment_method === 'pending'
          ? null
          : await this.prepareRefund(
              tx,
              transaction,
              merchantId,
              dto.refund_wallet_id,
            );

      // Guards against a double cancel, or a payment landing in between.
      const claimed = await tx.transactions.updateMany({
        where: {
          id,
          is_cancelled: false,
          payment_method: transaction.payment_method,
        },
        data: {
          is_cancelled: true,
          cancel_reason: dto.reason.trim(),
          cancelled_by: userId,
          cancel_approved_by: approvedBy,
          cancelled_at: new Date(),
          ...(transaction.order_source === ORDER_SOURCE_CUSTOMER && {
            order_status: ORDER_STATUS_COMPLETED,
            completed_at: new Date(),
          }),
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      if (!claimed.count) {
        throw new ConflictException(
          'Transaction has changed, reload and try again',
        );
      }

      if (refund) {
        await this.walletsService.recordEntry(tx, {
          merchantId,
          walletId: refund.walletId,
          outletId: transaction.outlet_id,
          transactionId: id,
          direction: 'out',
          amount: refund.amount,
          category: 'refund',
          note: `Refund #${id.slice(0, 8).toUpperCase()}: ${dto.reason.trim()}`.slice(
            0,
            255,
          ),
          userId,
        });
      }

      if (transaction.payment_method !== 'pending') {
        await lockProducts(
          tx,
          transaction.transaction_items.map((item) => item.product_id),
        );
        for (const item of this.inLockOrder(transaction.transaction_items)) {
          if (!item.product_id) continue;

          const restoredInventory = await tx.outlet_product_inventory.update({
            where: {
              outlet_id_product_id: {
                outlet_id: transaction.outlet_id,
                product_id: item.product_id,
              },
            },
            data: {
              stock_qty: { increment: item.qty },
              updated_by: userId,
              updated_at: new Date(),
            },
          });

          await tx.inventory_movements.create({
            data: {
              merchant_id: merchantId,
              outlet_id: transaction.outlet_id,
              product_id: item.product_id,
              change_qty: item.qty,
              stock_after: restoredInventory.stock_qty,
              reason: 'sale_cancel',
              ref_type: 'transaction_cancel',
              ref_id: id,
              created_by: userId,
              updated_by: userId,
            },
          });
        }
      }

      if (transaction.customer_session_id) {
        await tx.customer_sessions.updateMany({
          where: { id: transaction.customer_session_id },
          data: {
            status: 'closed',
            updated_at: new Date(),
          },
        });
      }
    });

    return this.prisma.transactions.findFirst({
      where: { id },
      include: { transaction_items: true, customer_sessions: true },
    });
  }

  private async createPosTransaction(
    dto: CreateTransactionDto,
    merchantId: string,
    userId: string,
  ) {
    const payNow = dto.pay_now !== false;
    const outlet = await this.assertOutletBelongsToMerchant(
      dto.outlet_id,
      merchantId,
    );
    const hasDiscount = dto.discount_type != null || dto.discount_value != null;
    if (hasDiscount) {
      await this.assertCanDiscount(userId, dto.outlet_id);
    }
    const prepared = await this.prepareTransactionPayload(
      dto,
      merchantId,
      userId,
      payNow,
      true,
    );
    const tableId = dto.table_id ?? null;
    // Without order tracking the goods leave with the buyer, so paid means done.
    const completeNow = payNow && outlet.order_tracking_enabled === false;

    const customer = dto.customer_id
      ? await this.prisma.customers.findFirst({
          where: { id: dto.customer_id, merchant_id: merchantId },
        })
      : null;
    if (dto.customer_id && !customer) {
      throw new NotFoundException(
        `Customer with ID ${dto.customer_id} not found`,
      );
    }

    if (tableId) {
      await this.assertTableBelongsToOutlet(tableId, dto.outlet_id, merchantId);
    }

    // An unpaid order gets its drawer when it is paid.
    const target = payNow
      ? await this.getPaymentTarget(
          dto.outlet_id,
          merchantId,
          dto.payment_method,
          dto.cash_wallet_id,
        )
      : null;
    const walletId = target?.walletId ?? null;

    const result = await this.prisma.$transaction(async (tx) => {
      if (!target) await this.assertAnyDrawerOpen(tx, outlet);
      const sessionId = target
        ? await this.claimDrawer(tx, outlet, target.drawerId, true)
        : null;
      const transaction = await tx.transactions.create({
        data: {
          outlet_id: dto.outlet_id,
          table_id: tableId,
          user_id: userId,
          cash_session_id: sessionId,
          cashier_id: userId,
          payment_method: payNow ? dto.payment_method : 'pending',
          total_amount: prepared.totalAmount,
          customer_id: customer?.id ?? null,
          customer_name_snapshot: customer?.name ?? null,
          customer_phone_snapshot: customer?.phone ?? null,
          discount_type: prepared.discountType,
          discount_value: prepared.discountValue,
          discount_amount: prepared.discountAmount,
          cash_received: payNow ? prepared.cashReceived : null,
          change_amount: payNow ? prepared.changeAmount : null,
          order_source: ORDER_SOURCE_POS,
          order_status: completeNow
            ? ORDER_STATUS_COMPLETED
            : ORDER_STATUS_ACCEPTED,
          accepted_at: new Date(),
          completed_at: completeNow ? new Date() : null,
          is_offline: dto.is_offline ?? false,
          device_id: dto.device_id ?? null,
          client_ref: dto.client_ref ?? null,
          created_by: userId,
          updated_by: userId,
        },
      });

      if (walletId) {
        await this.walletsService.recordEntry(tx, {
          merchantId,
          walletId,
          outletId: dto.outlet_id,
          transactionId: transaction.id,
          userId,
          direction: 'in',
          amount: prepared.totalAmount,
          category: 'penjualan',
        });
      }

      await lockProducts(
        tx,
        prepared.itemsData.map((item) => item.product_id),
      );
      await tx.transaction_items.createMany({
        data: prepared.itemsData.map((item) => ({
          transaction_id: transaction.id,
          product_id: item.product_id,
          product_name_snapshot: item.product_name_snapshot,
          price_snapshot: item.price_snapshot,
          cost_snapshot: item.cost_snapshot,
          options_snapshot: item.options_snapshot ?? undefined,
          qty: item.qty,
          subtotal: item.subtotal,
          customer_note: item.customer_note ?? null,
          created_by: userId,
          updated_by: userId,
        })),
      });

      if (payNow) {
        await this.applyInventorySale(
          tx,
          prepared.itemsData,
          merchantId,
          dto.outlet_id,
          transaction.id,
          userId,
        );
      }

      return transaction;
    });

    return this.prisma.transactions.findFirst({
      where: { id: result.id },
      include: { transaction_items: true, store_tables: true },
    });
  }

  async payTransaction(
    transactionId: string,
    dto: {
      payment_method: string;
      cash_received?: number;
      change_amount?: number;
      is_offline?: boolean;
      cash_wallet_id?: string;
    },
    merchantId: string,
    userId: string,
  ) {
    const transaction = await this.findOne(transactionId, merchantId, userId);

    if (transaction.is_cancelled) {
      throw new BadRequestException('Cannot pay a cancelled transaction');
    }

    if (transaction.payment_method !== 'pending') {
      throw new BadRequestException('Transaction has already been paid');
    }

    const outlet = await this.assertOutletBelongsToMerchant(
      transaction.outlet_id,
      merchantId,
    );
    const { walletId, drawerId } = await this.getPaymentTarget(
      transaction.outlet_id,
      merchantId,
      dto.payment_method,
      dto.cash_wallet_id,
    );

    const itemsPayload = transaction.transaction_items
      .filter((item) => item.product_id)
      .map((item) => ({
        product_id: item.product_id!,
        qty: item.qty,
        customer_note: item.customer_note ?? undefined,
        options_snapshot: item.options_snapshot ?? undefined,
      }));

    const prepared = await this.prepareTransactionPayload(
      {
        outlet_id: transaction.outlet_id,
        items: itemsPayload,
      },
      merchantId,
      userId,
      false,
      false,
      true,
    );
    const completeNow = outlet.order_tracking_enabled === false;
    // The customer owes the stored total (order-time prices and discount),
    // not what the items would cost today.
    const { cashReceived, changeAmount } = this.validatePayment(
      dto.payment_method,
      dto.cash_received,
      dto.change_amount,
      Number(transaction.total_amount),
    );

    await this.prisma.$transaction(async (tx) => {
      // Only cash needs an open drawer; other payments join it when there is one.
      const sessionId = await this.claimDrawer(
        tx,
        outlet,
        drawerId,
        dto.payment_method === 'cash',
      );

      // Claim the pending row first: of two concurrent pay calls only one may deduct stock.
      const claimed = await tx.transactions.updateMany({
        where: {
          id: transaction.id,
          payment_method: 'pending',
          is_cancelled: false,
        },
        data: {
          payment_method: dto.payment_method,
          cash_received: cashReceived,
          change_amount: changeAmount,
          is_offline: dto.is_offline ?? false,
          cash_session_id: sessionId,
          cashier_id: userId,
          ...(completeNow && {
            order_status: ORDER_STATUS_COMPLETED,
            accepted_at: transaction.accepted_at ?? new Date(),
            completed_at: transaction.completed_at ?? new Date(),
          }),
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('Transaction has already been paid');
      }

      if (completeNow && transaction.customer_session_id) {
        await tx.customer_sessions.update({
          where: { id: transaction.customer_session_id },
          data: { status: 'closed', updated_at: new Date() },
        });
      }

      await this.walletsService.recordEntry(tx, {
        merchantId,
        walletId,
        outletId: transaction.outlet_id,
        transactionId: transaction.id,
        userId,
        direction: 'in',
        amount: Number(transaction.total_amount),
        category: 'penjualan',
      });

      await lockProducts(
        tx,
        prepared.itemsData.map((item) => item.product_id),
      );
      await this.applyInventorySale(
        tx,
        prepared.itemsData,
        merchantId,
        transaction.outlet_id,
        transaction.id,
        userId,
      );
    });

    return this.prisma.transactions.findFirst({
      where: { id: transaction.id },
      include: {
        transaction_items: true,
        store_tables: true,
      },
    });
  }

  private async prepareTransactionPayload(
    dto: Partial<CreateTransactionDto> & {
      outlet_id: string;
      items: any[];
      payment_method?: string;
    },
    merchantId: string,
    userId?: string,
    validatePayment = true,
    allowDiscount = false,
    trustSnapshots = false,
  ) {
    await this.assertOutletBelongsToMerchant(dto.outlet_id, merchantId);

    if (userId) {
      const allowedOutletIds = await this.getAllowedOutletIds(
        userId,
        merchantId,
      );
      if (!allowedOutletIds.includes(dto.outlet_id)) {
        throw new ForbiddenException('You do not have access to this outlet');
      }
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Transaction must have at least one item');
    }

    const productIds = dto.items.map((i) => i.product_id);
    const uniqueProductIds = [...new Set(productIds)];
    const products = await this.prisma.products.findMany({
      where: {
        id: { in: uniqueProductIds },
        merchant_id: merchantId,
        is_active: true,
      },
    });

    if (products.length !== uniqueProductIds.length) {
      throw new NotFoundException('One or more products not found or inactive');
    }

    const inventoryRows = await this.prisma.outlet_product_inventory.findMany({
      where: {
        merchant_id: merchantId,
        outlet_id: dto.outlet_id,
        product_id: { in: uniqueProductIds },
        is_active: true,
      },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    const optionGroups = await this.prisma.product_option_groups.findMany({
      where: { product_id: { in: uniqueProductIds } },
      include: { product_options: { orderBy: { sort_order: 'asc' } } },
      orderBy: { sort_order: 'asc' },
    });
    const groupsByProduct = new Map<string, typeof optionGroups>();
    for (const group of optionGroups) {
      const list = groupsByProduct.get(group.product_id) ?? [];
      list.push(group);
      groupsByProduct.set(group.product_id, list);
    }
    const inventoryMap = new Map(
      inventoryRows.map((row) => [row.product_id, row]),
    );

    let totalAmount = 0;
    const itemsData: Array<{
      product_id: string;
      product_name_snapshot: string;
      price_snapshot: number;
      qty: number;
      subtotal: number;
      cost_snapshot: number | null;
      customer_note?: string;
      options_snapshot?: ItemOptionSnapshot[];
    }> = [];

    // Track remaining stock across items so duplicate product_id entries
    // (e.g. an original order line plus a later "Tambahan" line for the
    // same product) are validated cumulatively, not against a
    // stale snapshot.
    const remainingStockMap = new Map(
      inventoryRows.map((row) => [row.product_id, row.stock_qty]),
    );

    for (const item of dto.items) {
      const product = productMap.get(item.product_id);
      const outletInventory = inventoryMap.get(item.product_id);
      if (!product || !outletInventory) {
        throw new NotFoundException(
          `Inventory for product ${item.product_id} was not found`,
        );
      }

      const remainingStock = remainingStockMap.get(item.product_id) ?? 0;
      if (remainingStock < item.qty) {
        throw new BadRequestException(
          `Insufficient stock for product "${product.name}" in this outlet. Available: ${remainingStock}, Requested: ${item.qty}`,
        );
      }

      // Stored snapshots are only trusted when re-pricing an existing order
      // (pay-later); client input always goes through validation.
      const optionsSnapshot =
        trustSnapshots && Array.isArray(item.options_snapshot)
          ? (item.options_snapshot as ItemOptionSnapshot[])
          : this.resolveItemOptions(
              product.name,
              groupsByProduct.get(product.id) ?? [],
              item.option_ids,
            );
      const optionsTotal = optionsSnapshot.reduce(
        (sum, option) => sum + option.price_delta,
        0,
      );
      const price = Number((Number(product.price) + optionsTotal).toFixed(2));
      const subtotal = price * item.qty;
      totalAmount += subtotal;

      remainingStockMap.set(item.product_id, remainingStock - item.qty);

      itemsData.push({
        product_id: product.id,
        product_name_snapshot: product.name,
        price_snapshot: price,
        qty: item.qty,
        subtotal,
        cost_snapshot: product.cost == null ? null : Number(product.cost),
        customer_note: item.customer_note,
        options_snapshot: optionsSnapshot.length ? optionsSnapshot : undefined,
      });
    }

    // Discounts come only from callers that opted in (POS orders); catalog
    // and add-items flows never read them from client input.
    const { discountType, discountValue, discountAmount } = allowDiscount
      ? this.computeDiscount(totalAmount, dto.discount_type, dto.discount_value)
      : { discountType: null, discountValue: null, discountAmount: 0 };
    totalAmount = Number((totalAmount - discountAmount).toFixed(2));

    let cashReceived: number | null = null;
    let changeAmount: number | null = null;
    if (validatePayment) {
      ({ cashReceived, changeAmount } = this.validatePayment(
        dto.payment_method ?? 'cash',
        dto.cash_received,
        dto.change_amount,
        totalAmount,
      ));
    }

    return {
      totalAmount,
      discountType,
      discountValue,
      discountAmount,
      itemsData,
      cashReceived,
      changeAmount,
      userId,
    };
  }

  private resolveItemOptions(
    productName: string,
    groups: Array<{
      name: string;
      is_required: boolean;
      allow_multiple: boolean;
      product_options: Array<{
        id: string;
        name: string;
        price_delta: unknown;
      }>;
    }>,
    optionIds: string[] = [],
  ): ItemOptionSnapshot[] {
    const unclaimed = new Set(optionIds);
    const snapshot: ItemOptionSnapshot[] = [];
    for (const group of groups) {
      const picked = group.product_options.filter((o) => unclaimed.has(o.id));
      picked.forEach((o) => unclaimed.delete(o.id));
      if (group.is_required && picked.length === 0) {
        throw new BadRequestException(
          `Option group "${group.name}" is required for "${productName}"`,
        );
      }
      if (!group.allow_multiple && picked.length > 1) {
        throw new BadRequestException(
          `Option group "${group.name}" allows only one choice`,
        );
      }
      for (const option of picked) {
        snapshot.push({
          option_id: option.id,
          group_name: group.name,
          name: option.name,
          price_delta: Number(option.price_delta),
        });
      }
    }
    if (unclaimed.size > 0) {
      throw new BadRequestException(
        `Unknown option for product "${productName}"`,
      );
    }
    return snapshot;
  }

  private computeDiscount(
    subtotal: number,
    type?: 'amount' | 'percent',
    value?: number,
  ) {
    if (type == null && value == null) {
      return { discountType: null, discountValue: null, discountAmount: 0 };
    }
    if (type == null || value == null) {
      throw new BadRequestException(
        'discount_type and discount_value must be sent together',
      );
    }
    if (type === 'percent' && value > 100) {
      throw new BadRequestException('Percent discount cannot exceed 100');
    }
    const discountAmount =
      type === 'percent'
        ? Number(((subtotal * value) / 100).toFixed(2))
        : value;
    if (discountAmount > subtotal) {
      throw new BadRequestException('Discount cannot exceed the subtotal');
    }
    return { discountType: type, discountValue: value, discountAmount };
  }

  // What cancelling a paid sale must pay back, or null if no money was recorded.
  private async prepareRefund(
    tx: Prisma.TransactionClient,
    transaction: { id: string; outlet_id: string },
    merchantId: string,
    refundWalletId?: string,
  ) {
    const sale = await tx.wallet_entries.findFirst({
      where: {
        merchant_id: merchantId,
        transaction_id: transaction.id,
        category: 'penjualan',
      },
    });
    if (!sale) return null;

    const walletId = refundWalletId ?? sale.wallet_id;
    const wallet = await tx.wallets.findFirst({
      where: { id: walletId, merchant_id: merchantId },
    });
    if (!wallet) {
      throw new NotFoundException(`Wallet with ID ${walletId} not found`);
    }
    if (wallet.is_active === false) {
      throw new BadRequestException(
        `${wallet.name} sudah nonaktif. Pilih wallet lain untuk pengembalian uang.`,
      );
    }
    if (wallet.type === 'cash') {
      const outlet = await tx.outlets.findFirst({
        where: { id: transaction.outlet_id, merchant_id: merchantId },
      });
      if (
        outlet?.cash_session_required &&
        !(await this.walletsService.lockOpenSession(tx, wallet.id))
      ) {
        throw new BadRequestException('Kasir belum dibuka');
      }
    }
    return { walletId, amount: Number(sale.amount) };
  }

  // Roles are per outlet, so check the role the user holds at this outlet.
  private async hasOutletPermission(
    userId: string,
    outletId: string,
    code: string,
  ) {
    const granted = await this.prisma.role_permissions.count({
      where: {
        permissions: { code },
        roles: {
          user_roles: { some: { user_id: userId, outlet_id: outletId } },
        },
      },
    });
    return granted > 0;
  }

  private async assertCanDiscount(userId: string, outletId: string) {
    if (
      !(await this.hasOutletPermission(userId, outletId, PERMISSION_DISCOUNT))
    ) {
      throw new ForbiddenException(
        `Permission denied. Required: ${PERMISSION_DISCOUNT}`,
      );
    }
  }

  // Returns the id of whoever approved the cancellation. Holders of
  // transaction.cancel_approve approve themselves; everyone else needs the PIN
  // of a manager at this outlet.
  private async resolveCancelApprover(
    userId: string,
    outletId: string,
    merchantId: string,
    pin?: string,
  ): Promise<string> {
    if (
      await this.hasOutletPermission(
        userId,
        outletId,
        PERMISSION_CANCEL_APPROVE,
      )
    ) {
      return userId;
    }
    if (!pin) {
      throw new ForbiddenException('Manager approval PIN is required');
    }

    const state = this.pinFailures.get(userId);
    if (state && state.lockedUntil > Date.now()) {
      throw new HttpException(
        'Too many wrong PIN attempts. Try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const approvers = await this.prisma.users.findMany({
      where: {
        merchant_id: merchantId,
        is_active: true,
        pin_hash: { not: null },
        user_roles: {
          some: {
            outlet_id: outletId,
            roles: {
              role_permissions: {
                some: { permissions: { code: PERMISSION_CANCEL_APPROVE } },
              },
            },
          },
        },
      },
      select: { id: true, pin_hash: true },
    });
    if (approvers.length === 0) {
      throw new BadRequestException(
        'No manager with an approval PIN is set for this outlet',
      );
    }

    for (const approver of approvers) {
      if (await bcrypt.compare(pin, approver.pin_hash!)) {
        this.pinFailures.delete(userId);
        return approver.id;
      }
    }

    // The count is zeroed when a lock starts, so an expired lock begins fresh.
    const count = (state?.count ?? 0) + 1;
    this.pinFailures.set(userId, {
      count: count >= PIN_MAX_FAILURES ? 0 : count,
      lockedUntil: count >= PIN_MAX_FAILURES ? Date.now() + PIN_LOCK_MS : 0,
    });
    throw new ForbiddenException('Invalid approval PIN');
  }

  private validatePayment(
    paymentMethod: string,
    cashReceivedInput: number | undefined,
    changeAmountInput: number | undefined,
    totalAmount: number,
  ) {
    const cashReceived =
      paymentMethod === 'cash' ? Number(cashReceivedInput ?? 0) : null;
    const changeAmount =
      paymentMethod === 'cash' ? Number(changeAmountInput ?? 0) : null;

    if (paymentMethod === 'cash') {
      if (cashReceived === null || Number.isNaN(cashReceived)) {
        throw new BadRequestException(
          'cash_received is required for cash payment',
        );
      }
      if (cashReceived < totalAmount) {
        throw new BadRequestException(
          'cash_received must be greater than or equal to total_amount',
        );
      }

      const expectedChange = Number((cashReceived - totalAmount).toFixed(2));
      if (changeAmount === null || Number.isNaN(changeAmount)) {
        throw new BadRequestException(
          'change_amount is required for cash payment',
        );
      }
      if (Number(changeAmount.toFixed(2)) !== expectedChange) {
        throw new BadRequestException(
          'change_amount does not match cash_received - total_amount',
        );
      }
    }

    return { cashReceived, changeAmount };
  }

  /**
   * Session a sale belongs to, locked for the rest of the database transaction.
   * Null when the outlet does not use drawer sessions, or none is open and the
   * payment does not need one.
   */
  private async claimDrawer(
    tx: Prisma.TransactionClient,
    outlet: { id: string; cash_session_required: boolean },
    drawerId: string | null,
    needed: boolean,
  ) {
    if (!outlet.cash_session_required) return null;
    const sessionId = drawerId
      ? await this.walletsService.lockOpenSession(tx, drawerId)
      : null;
    if (!sessionId && needed) {
      throw new BadRequestException('Kasir belum dibuka');
    }
    return sessionId;
  }

  private async assertAnyDrawerOpen(
    tx: Prisma.TransactionClient,
    outlet: { id: string; cash_session_required: boolean },
  ) {
    if (!outlet.cash_session_required) return;
    const open = await tx.cash_sessions.findFirst({
      where: { outlet_id: outlet.id, open_wallet_id: { not: null } },
      select: { id: true },
    });
    if (!open) throw new BadRequestException('Kasir belum dibuka');
  }

  /** Where the money goes, and the drawer whose session the sale belongs to. */
  private async getPaymentTarget(
    outletId: string,
    merchantId: string,
    paymentMethod: string,
    cashWalletId?: string,
  ) {
    const mappedId = await this.getPaymentWalletId(outletId, paymentMethod);
    const drawerId = await this.getDrawerId(outletId, merchantId, cashWalletId);
    return {
      drawerId,
      walletId: paymentMethod === 'cash' && drawerId ? drawerId : mappedId,
    };
  }

  /** The drawer the device named. It may be left out while there is only one. */
  private async getDrawerId(
    outletId: string,
    merchantId: string,
    cashWalletId?: string,
  ) {
    const drawers = await this.prisma.wallets.findMany({
      where: {
        merchant_id: merchantId,
        outlet_id: outletId,
        type: 'cash',
        is_active: true,
      },
      select: { id: true },
    });
    if (cashWalletId) {
      if (!drawers.some((drawer) => drawer.id === cashWalletId)) {
        throw new BadRequestException('Laci kasir tidak tersedia');
      }
      return cashWalletId;
    }
    if (drawers.length > 1) throw new BadRequestException('Pilih laci kasir');
    return drawers[0]?.id ?? null;
  }

  /** The wallet that receives a payment method at this outlet. */
  private async getPaymentWalletId(outletId: string, paymentMethod: string) {
    const mapping = await this.prisma.outlet_payment_wallets.findFirst({
      where: { outlet_id: outletId, payment_method: paymentMethod },
    });
    if (!mapping) {
      throw new BadRequestException(
        `Payment method "${paymentMethod}" is not available at this outlet`,
      );
    }
    return mapping.wallet_id;
  }

  /** Every stock change locks products in this order, so none can deadlock. */
  private inLockOrder<T extends { product_id: string | null }>(items: T[]) {
    return [...items].sort((a, b) =>
      (a.product_id ?? '') < (b.product_id ?? '') ? -1 : 1,
    );
  }

  private async applyInventorySale(
    tx: Prisma.TransactionClient,
    itemsData: Array<{
      product_id: string;
      product_name_snapshot: string;
      qty: number;
    }>,
    merchantId: string,
    outletId: string,
    transactionId: string,
    userId: string,
  ) {
    for (const item of this.inLockOrder(itemsData)) {
      const inventory = await tx.outlet_product_inventory.update({
        where: {
          outlet_id_product_id: {
            outlet_id: outletId,
            product_id: item.product_id,
          },
        },
        data: {
          stock_qty: { decrement: item.qty },
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      // Another sale may have taken the stock since it was checked.
      if (inventory.stock_qty < 0) {
        throw new BadRequestException(
          `Insufficient stock for product "${item.product_name_snapshot}" in this outlet. Available: ${inventory.stock_qty + item.qty}, Requested: ${item.qty}`,
        );
      }

      await tx.inventory_movements.create({
        data: {
          merchant_id: merchantId,
          outlet_id: outletId,
          product_id: item.product_id,
          change_qty: -item.qty,
          stock_after: inventory.stock_qty,
          reason: 'sale',
          ref_type: 'transaction',
          ref_id: transactionId,
          created_by: userId,
          updated_by: userId,
        },
      });
    }
  }

  private async getMerchantOutletIds(merchantId: string) {
    const outlets = await this.prisma.outlets.findMany({
      where: { merchant_id: merchantId },
      select: { id: true },
    });

    return outlets.map((o) => o.id);
  }

  private async assertOutletBelongsToMerchant(
    outletId: string,
    merchantId: string,
  ) {
    const outlet = await this.prisma.outlets.findFirst({
      where: { id: outletId, merchant_id: merchantId },
    });
    if (!outlet) {
      throw new UnauthorizedException(
        `Outlet with ID ${outletId} does not belong to your merchant`,
      );
    }

    return outlet;
  }

  private async assertTableBelongsToOutlet(
    tableId: string,
    outletId: string,
    merchantId: string,
  ) {
    const table = await this.prisma.store_tables.findFirst({
      where: {
        id: tableId,
        outlet_id: outletId,
        merchant_id: merchantId,
        is_active: true,
      },
    });

    if (!table) {
      throw new NotFoundException('Selected table is not available');
    }

    return table;
  }

  async getAllowedOutletIds(
    userId: string,
    merchantId: string,
  ): Promise<string[]> {
    const userRoles = await this.prisma.user_roles.findMany({
      where: {
        user_id: userId,
        outlets: {
          merchant_id: merchantId,
        },
      },
      include: {
        roles: true,
      },
    });

    const isOwner = userRoles.some((ur) => ur.roles?.name === 'owner');

    if (isOwner) {
      return this.getMerchantOutletIds(merchantId);
    }

    return userRoles.map((ur) => ur.outlet_id).filter(Boolean) as string[];
  }
}
