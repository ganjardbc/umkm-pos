import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import {
  ENTRY_CATEGORIES,
  EntryCategory,
  EntryDirection,
  LIMIT_EXEMPT_CATEGORIES,
  MANUAL_CASH_CATEGORIES,
} from './wallet.constants';
import { RecordCashEntryDto } from './dto/record-cash-entry.dto';
import { WalletEntriesDto } from './dto/wallet-queries.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import {
  businessDayRange,
  startOfBusinessDay,
} from '../common/utils/business-day';

export interface RecordEntryInput {
  merchantId: string;
  walletId: string;
  direction: EntryDirection;
  amount: number;
  category: EntryCategory;
  outletId?: string;
  transactionId?: string;
  transferId?: string;
  note?: string;
  clientRef?: string;
  userId?: string;
  /** False only for drawer count results and corrections of closed sessions. */
  linkSession?: boolean;
}

const signedTotal = (
  sums: { direction: string; _sum: { amount: unknown } }[],
) => {
  const total = sums.reduce(
    (acc, s) =>
      acc + (s.direction === 'in' ? 1 : -1) * Number(s._sum.amount ?? 0),
    0,
  );
  return Math.round(total * 100) / 100;
};

@Injectable()
export class WalletsService {
  constructor(private prisma: PrismaService) {}

  /** Active wallets usable at an outlet. No balances: cashiers can call this. */
  findForOutlet(outletId: string, merchantId: string) {
    return this.prisma.wallets.findMany({
      where: {
        merchant_id: merchantId,
        is_active: true,
        OR: [{ outlet_id: outletId }, { outlet_id: null }],
      },
      select: { id: true, name: true, type: true },
      orderBy: [{ type: 'desc' }, { name: 'asc' }],
    });
  }

  /**
   * Active wallets the user may read, with their ledger balance. PermissionGuard
   * cannot scope a list or a merchant-level wallet, so it is done here.
   */
  async findBalances(merchantId: string, userId: string, outletId?: string) {
    const scope = await this.readableOutlets(merchantId, userId);
    if (outletId && scope !== 'all' && !scope.includes(outletId)) {
      throw new ForbiddenException('You do not have access to this outlet');
    }
    const wallets = await this.prisma.wallets.findMany({
      where: {
        merchant_id: merchantId,
        is_active: true,
        // Only an owner sees merchant-level wallets (no outlet).
        ...(outletId
          ? {
              OR: [
                { outlet_id: outletId },
                ...(scope === 'all' ? [{ outlet_id: null }] : []),
              ],
            }
          : scope !== 'all' && { outlet_id: { in: scope } }),
      },
      select: {
        id: true,
        name: true,
        type: true,
        outlet_id: true,
        outlets: { select: { name: true } },
      },
      orderBy: [{ type: 'desc' }, { name: 'asc' }],
    });
    const sums = await this.prisma.wallet_entries.groupBy({
      by: ['wallet_id', 'direction'],
      where: { wallet_id: { in: wallets.map((w) => w.id) } },
      _sum: { amount: true },
    });

    return wallets.map(({ outlets, ...wallet }) => ({
      ...wallet,
      outlet_name: outlets?.name ?? null,
      balance: signedTotal(sums.filter((s) => s.wallet_id === wallet.id)),
    }));
  }

  /** Ledger of one wallet, newest first. */
  async findEntries(
    walletId: string,
    merchantId: string,
    userId: string,
    query: WalletEntriesDto,
  ) {
    const scope = await this.readableOutlets(merchantId, userId);
    const wallet = await this.prisma.wallets.findFirst({
      where: { id: walletId, merchant_id: merchantId },
    });
    if (!wallet) {
      throw new NotFoundException(`Wallet with ID ${walletId} not found`);
    }
    if (
      scope !== 'all' &&
      (!wallet.outlet_id || !scope.includes(wallet.outlet_id))
    ) {
      throw new ForbiddenException('You do not have access to this wallet');
    }

    const { date_from, date_to, page = 1, limit = 10 } = query;
    const where: Prisma.wallet_entriesWhereInput = {
      wallet_id: walletId,
      merchant_id: merchantId,
      ...((date_from || date_to) && {
        occurred_at: {
          ...(date_from && { gte: businessDayRange(date_from).from }),
          ...(date_to && { lt: businessDayRange(date_to).to }),
        },
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.wallet_entries.findMany({
        where,
        select: {
          id: true,
          direction: true,
          category: true,
          amount: true,
          note: true,
          occurred_at: true,
          transaction_id: true,
          cash_session_id: true,
          transfer_id: true,
          outlets: { select: { name: true } },
          users: { select: { name: true } },
        },
        orderBy: [{ occurred_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.wallet_entries.count({ where }),
    ]);

    return {
      data: rows.map(({ outlets, users, amount, ...row }) => ({
        ...row,
        amount: Number(amount),
        outlet_name: outlets?.name ?? null,
        created_by_name: users?.name ?? null,
      })),
      meta: PaginationDto.calculateMeta(total, page, limit),
    };
  }

  /** Outlets where the user holds wallet.read; an owner reads everything. */
  private async readableOutlets(
    merchantId: string,
    userId: string,
  ): Promise<'all' | string[]> {
    const roles = await this.prisma.user_roles.findMany({
      where: { user_id: userId, outlets: { merchant_id: merchantId } },
      select: {
        outlet_id: true,
        roles: {
          select: {
            name: true,
            role_permissions: {
              select: { permissions: { select: { code: true } } },
            },
          },
        },
      },
    });
    if (roles.some((r) => r.roles.name === 'owner')) return 'all';
    return roles
      .filter((r) =>
        r.roles.role_permissions.some(
          (rp) => rp.permissions.code === 'wallet.read',
        ),
      )
      .map((r) => r.outlet_id);
  }

  /**
   * Money put into or taken out of a drawer by hand, open or closed. Never
   * returns a balance: that would reveal the expected cash to the cashier.
   */
  async recordCashEntry(
    walletId: string,
    merchantId: string,
    userId: string,
    dto: RecordCashEntryDto,
  ) {
    const allowed: readonly string[] = MANUAL_CASH_CATEGORIES[dto.direction];
    if (!allowed.includes(dto.category)) {
      throw new BadRequestException(
        `Category ${dto.category} cannot move money ${dto.direction}`,
      );
    }
    const isTransfer = dto.category === 'pindah_dana';
    if (isTransfer !== Boolean(dto.to_wallet_id)) {
      throw new BadRequestException(
        'to_wallet_id is required for pindah_dana and only for it',
      );
    }
    if (dto.to_wallet_id === walletId) {
      throw new BadRequestException('Cannot move money to the same wallet');
    }
    const drawer = await this.prisma.wallets.findFirst({
      where: { id: walletId, merchant_id: merchantId },
    });
    if (!drawer) {
      throw new NotFoundException(`Wallet with ID ${walletId} not found`);
    }
    const outletId = drawer.outlet_id;
    if (drawer.type !== 'cash' || !outletId) {
      throw new BadRequestException(
        'Only a cash drawer accepts manual entries',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Session before wallet, the order payments lock in. The wallet lock
      // keeps two cash-outs from both fitting under the daily limit.
      await this.lockOpenSession(tx, walletId);
      await tx.$queryRaw`SELECT id FROM wallets WHERE id = ${walletId} FOR UPDATE`;

      const replay = dto.client_ref
        ? await tx.wallet_entries.findFirst({
            where: { merchant_id: merchantId, client_ref: dto.client_ref },
          })
        : null;
      if (!replay && dto.direction === 'out') {
        await this.assertWithinCashOutLimit(tx, walletId, outletId, dto.amount);
      }

      const transferId = isTransfer ? randomUUID() : undefined;
      const shared = {
        merchantId,
        outletId,
        amount: dto.amount,
        category: dto.category,
        transferId,
        note: dto.note?.trim() || undefined,
        userId,
      };
      const entry = (await this.recordEntry(tx, {
        ...shared,
        walletId,
        direction: dto.direction,
        clientRef: dto.client_ref,
      }))!;

      if (!replay) {
        if (dto.to_wallet_id) {
          await this.recordEntry(tx, {
            ...shared,
            walletId: dto.to_wallet_id,
            direction: 'in',
          });
        }
        if (entry.cash_session_id) {
          await tx.cash_session_audit_logs.create({
            data: {
              cash_session_id: entry.cash_session_id,
              action: 'cash_entry_added',
              user_id: userId,
              action_details: {
                entry_id: entry.id,
                direction: dto.direction,
                category: dto.category,
                amount: dto.amount,
              },
            },
          });
        }
      }

      return {
        id: entry.id,
        wallet_id: entry.wallet_id,
        direction: entry.direction,
        category: entry.category,
        amount: Number(entry.amount),
        note: entry.note,
        cash_session_id: entry.cash_session_id,
        created_at: entry.created_at,
      };
    });
  }

  private async assertWithinCashOutLimit(
    tx: Prisma.TransactionClient,
    walletId: string,
    outletId: string,
    amount: number,
  ) {
    const outlet = await tx.outlets.findFirst({
      where: { id: outletId },
      select: { cash_out_daily_limit: true },
    });
    if (outlet?.cash_out_daily_limit == null) return;
    const limit = Number(outlet.cash_out_daily_limit);
    const today = await tx.wallet_entries.aggregate({
      where: {
        wallet_id: walletId,
        direction: 'out',
        category: { notIn: LIMIT_EXEMPT_CATEGORIES },
        created_at: { gte: startOfBusinessDay() },
      },
      _sum: { amount: true },
    });
    const used = Number(today._sum.amount ?? 0);
    if (used + amount > limit + 0.001) {
      throw new BadRequestException(
        `Batas kas keluar harian terlampaui. Terpakai ${used}, batas ${limit}.`,
      );
    }
  }

  /** Ledger balance: everything in minus everything out. */
  async balance(tx: Prisma.TransactionClient, walletId: string) {
    const sums = await tx.wallet_entries.groupBy({
      by: ['direction'],
      where: { wallet_id: walletId },
      _sum: { amount: true },
    });
    return signedTotal(sums);
  }

  /**
   * Id of the drawer's open session, row-locked until the transaction ends so it
   * cannot close while money is being added to it.
   */
  async lockOpenSession(tx: Prisma.TransactionClient, walletId: string) {
    const open = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM cash_sessions WHERE open_wallet_id = ${walletId} FOR UPDATE`;
    return open[0]?.id ?? null;
  }

  /**
   * The only way money is written to the ledger. Runs inside the caller's
   * database transaction. Returns null for a zero amount.
   */
  async recordEntry(tx: Prisma.TransactionClient, input: RecordEntryInput) {
    const amount = Math.round(input.amount * 100) / 100;
    if (!Number.isFinite(amount) || amount < 0) {
      throw new BadRequestException('Amount must be a positive number');
    }
    const directions: readonly EntryDirection[] =
      ENTRY_CATEGORIES[input.category].directions;
    if (!directions.includes(input.direction)) {
      throw new BadRequestException(
        `Category ${input.category} cannot move money ${input.direction}`,
      );
    }
    if (amount === 0) return null;

    const wallet = await tx.wallets.findFirst({
      where: { id: input.walletId, merchant_id: input.merchantId },
    });
    if (!wallet) {
      throw new NotFoundException(`Wallet with ID ${input.walletId} not found`);
    }
    if (wallet.outlet_id && input.outletId) {
      if (wallet.outlet_id !== input.outletId) {
        throw new BadRequestException('Wallet belongs to another outlet');
      }
    } else if (input.outletId) {
      const owned = await tx.outlets.count({
        where: { id: input.outletId, merchant_id: input.merchantId },
      });
      if (!owned) throw new NotFoundException('Outlet not found');
    }

    if (input.clientRef) {
      const existing = await tx.wallet_entries.findFirst({
        where: { merchant_id: input.merchantId, client_ref: input.clientRef },
      });
      if (existing) {
        const same =
          existing.wallet_id === input.walletId &&
          existing.direction === input.direction &&
          existing.category === input.category &&
          Number(existing.amount) === amount;
        if (!same) {
          throw new ConflictException('client_ref has already been used');
        }
        return existing;
      }
    }
    if (!wallet.is_active) {
      throw new BadRequestException('Wallet is not active');
    }

    const sessionId =
      wallet.type === 'cash' && input.linkSession !== false
        ? await this.lockOpenSession(tx, wallet.id)
        : null;

    try {
      return await tx.wallet_entries.create({
        data: {
          merchant_id: input.merchantId,
          wallet_id: wallet.id,
          outlet_id: input.outletId ?? wallet.outlet_id,
          cash_session_id: sessionId,
          transaction_id: input.transactionId ?? null,
          transfer_id: input.transferId ?? null,
          direction: input.direction,
          amount,
          category: input.category,
          note: input.note ?? null,
          client_ref: input.clientRef ?? null,
          created_by: input.userId ?? null,
        },
      });
    } catch (error) {
      // Lost a race on client_ref or (transaction_id, category).
      if ((error as { code?: string })?.code === 'P2002') {
        throw new ConflictException('This entry has already been recorded');
      }
      throw error;
    }
  }
}
