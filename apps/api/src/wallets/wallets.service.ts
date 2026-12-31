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
  WALLET_CATEGORIES,
} from './wallet.constants';
import { RecordCashEntryDto } from './dto/record-cash-entry.dto';
import { WalletEntriesDto } from './dto/wallet-queries.dto';
import {
  AdjustBalanceDto,
  CreateMovementDto,
} from './dto/wallet-movements.dto';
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
  categoryId?: string;
  outletId?: string;
  transactionId?: string;
  transferId?: string;
  note?: string;
  clientRef?: string;
  userId?: string;
  /** False only for drawer count results and corrections of closed sessions. */
  linkSession?: boolean;
  occurredAt?: Date;
  /** Set on a correction, which moves money against its category. */
  reversesEntryId?: string;
}

/** A balance that was really counted, not a correction of one. */
export const REAL_COUNT = {
  category: { in: ['saldo_awal', 'penyesuaian_saldo'] },
  reverses_entry_id: null,
  reversed_by: { is: null },
};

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

const rupiah = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`;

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
  async findBalances(
    merchantId: string,
    userId: string,
    outletId?: string,
    includeInactive = false,
  ) {
    const scope = await this.outletsWith('wallet.read', merchantId, userId);
    if (outletId && scope !== 'all' && !scope.includes(outletId)) {
      throw new ForbiddenException('You do not have access to this outlet');
    }
    const wallets = await this.prisma.wallets.findMany({
      where: {
        merchant_id: merchantId,
        ...(!includeInactive && { is_active: true }),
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
        is_active: true,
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
    const scope = await this.outletsWith('wallet.read', merchantId, userId);
    await this.getScopedWallet(walletId, merchantId, scope);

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
          entry_categories: { select: { name: true } },
          amount: true,
          note: true,
          occurred_at: true,
          transaction_id: true,
          cash_session_id: true,
          transfer_id: true,
          reverses_entry_id: true,
          reversed_by: { select: { id: true } },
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
      data: rows.map(
        ({
          outlets,
          users,
          amount,
          entry_categories,
          reversed_by,
          ...row
        }) => ({
          ...row,
          is_reversed: Boolean(reversed_by),
          category_name: entry_categories?.name ?? null,
          amount: Number(amount),
          outlet_name: outlets?.name ?? null,
          created_by_name: users?.name ?? null,
        }),
      ),
      meta: PaginationDto.calculateMeta(total, page, limit),
    };
  }

  async getScopedWallet(
    walletId: string,
    merchantId: string,
    scope: 'all' | string[],
  ) {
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
    return wallet;
  }

  /** Outlets where the user holds the permission; an owner holds it everywhere. */
  async outletsWith(
    permission: string,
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
          (rp) => rp.permissions.code === permission,
        ),
      )
      .map((r) => r.outlet_id);
  }

  /** The built-in category behind the request; a custom one brings its own. */
  private async resolveCategory(
    merchantId: string,
    dto: {
      direction: EntryDirection;
      category?: EntryCategory;
      category_id?: string;
    },
  ): Promise<EntryCategory> {
    if (!dto.category_id) return dto.category!;
    const custom = await this.prisma.entry_categories.findFirst({
      where: { id: dto.category_id, merchant_id: merchantId, is_active: true },
    });
    if (!custom || custom.direction !== dto.direction) {
      throw new BadRequestException('Kategori tidak tersedia');
    }
    return custom.base_category as EntryCategory;
  }

  /** Income, expense or transfer recorded by an owner or manager. */
  async createMovement(
    walletId: string,
    merchantId: string,
    userId: string,
    dto: CreateMovementDto,
  ) {
    const category = await this.resolveCategory(merchantId, dto);
    const allowed: readonly string[] = WALLET_CATEGORIES[dto.direction];
    if (!allowed.includes(category)) {
      throw new BadRequestException(
        `Category ${category} cannot move money ${dto.direction}`,
      );
    }
    const isTransfer = category === 'pindah_dana';
    if (isTransfer !== Boolean(dto.to_wallet_id)) {
      throw new BadRequestException(
        'to_wallet_id is required for pindah_dana and only for it',
      );
    }
    if (dto.to_wallet_id === walletId) {
      throw new BadRequestException('Cannot move money to the same wallet');
    }
    const scope = await this.outletsWith('wallet.create', merchantId, userId);
    const wallets = [
      await this.getScopedWallet(walletId, merchantId, scope),
      ...(dto.to_wallet_id
        ? [await this.getScopedWallet(dto.to_wallet_id, merchantId, scope)]
        : []),
    ];
    const occurredAt = this.parseBackdate(wallets, dto.occurred_at);

    return this.prisma.$transaction(async (tx) => {
      await this.lockWallets(tx, wallets);
      const replay = dto.client_ref
        ? await tx.wallet_entries.findFirst({
            where: { merchant_id: merchantId, client_ref: dto.client_ref },
          })
        : null;
      if (!replay) await this.assertNotBeforeCount(tx, wallets, occurredAt);

      const shared = {
        merchantId,
        amount: dto.amount,
        category,
        categoryId: dto.category_id,
        transferId: isTransfer ? randomUUID() : undefined,
        note: dto.note?.trim() || undefined,
        userId,
        occurredAt,
      };
      const entry = (await this.recordEntry(tx, {
        ...shared,
        walletId,
        direction: dto.direction,
        clientRef: dto.client_ref,
      }))!;
      if (!replay) {
        await this.auditSessionEntry(tx, entry, userId);
        if (dto.to_wallet_id) {
          const received = await this.recordEntry(tx, {
            ...shared,
            walletId: dto.to_wallet_id,
            direction: 'in',
          });
          await this.auditSessionEntry(tx, received!, userId);
        }
      }
      return this.movementResult(tx, walletId, entry);
    });
  }

  /** The date typed for a money entry; drawers only take entries as they happen. */
  parseBackdate(wallets: { type: string }[], occurredAt?: string) {
    if (!occurredAt) return undefined;
    if (wallets.some((w) => w.type === 'cash')) {
      throw new BadRequestException('A cash drawer cannot be backdated');
    }
    const date = new Date(occurredAt);
    if (date.getTime() > Date.now()) {
      throw new BadRequestException('occurred_at cannot be in the future');
    }
    return date;
  }

  /** A counted balance already includes anything older than the count. */
  async assertNotBeforeCount(
    tx: Prisma.TransactionClient,
    wallets: { id: string }[],
    occurredAt?: Date,
  ) {
    if (!occurredAt) return;
    const countedSince = await tx.wallet_entries.findFirst({
      where: {
        wallet_id: { in: wallets.map((w) => w.id) },
        ...REAL_COUNT,
        occurred_at: { gt: occurredAt },
      },
    });
    if (countedSince) {
      throw new BadRequestException(
        'Tanggal tidak boleh sebelum penyesuaian saldo terakhir',
      );
    }
  }

  /** Sets a wallet to the balance that was really counted. */
  async adjustBalance(
    walletId: string,
    merchantId: string,
    userId: string,
    dto: AdjustBalanceDto,
  ) {
    const scope = await this.outletsWith('wallet.create', merchantId, userId);
    const wallet = await this.getScopedWallet(walletId, merchantId, scope);

    return this.prisma.$transaction(async (tx) => {
      // Holding the wallet keeps sales out while the difference is computed.
      const [sessionId] = await this.lockWallets(tx, [wallet]);
      if (dto.client_ref) {
        const replay = await tx.wallet_entries.findFirst({
          where: { merchant_id: merchantId, client_ref: dto.client_ref },
        });
        if (replay) {
          if (replay.wallet_id !== walletId) {
            throw new ConflictException('client_ref has already been used');
          }
          return this.movementResult(tx, walletId, replay);
        }
      }
      if (sessionId) {
        throw new BadRequestException(
          'Laci sedang dibuka. Hitung uangnya lewat tutup kasir.',
        );
      }
      const diff =
        Math.round(
          (dto.actual_balance - (await this.balance(tx, walletId))) * 100,
        ) / 100;
      if (diff === 0) return this.movementResult(tx, walletId, null);

      const counted =
        (await tx.wallet_entries.count({
          where: { wallet_id: walletId, category: 'saldo_awal' },
        })) +
        (await tx.cash_sessions.count({ where: { wallet_id: walletId } }));
      const entry = await this.recordEntry(tx, {
        merchantId,
        walletId,
        userId,
        direction: diff > 0 ? 'in' : 'out',
        amount: Math.abs(diff),
        category: counted ? 'penyesuaian_saldo' : 'saldo_awal',
        note: dto.note?.trim() || undefined,
        clientRef: dto.client_ref,
      });
      return this.movementResult(tx, walletId, entry);
    });
  }

  /**
   * Locks drawers' open sessions, then the wallet rows, each in id order so two
   * opposite transfers cannot deadlock. Returns the open session ids.
   */
  async lockWallets(
    tx: Prisma.TransactionClient,
    wallets: { id: string; type: string }[],
  ) {
    const sorted = [...wallets].sort((a, b) => a.id.localeCompare(b.id));
    const sessions: (string | null)[] = [];
    for (const w of sorted) {
      if (w.type === 'cash') {
        sessions.push(await this.lockOpenSession(tx, w.id));
      }
    }
    for (const w of sorted) {
      await tx.$queryRaw`SELECT id FROM wallets WHERE id = ${w.id} FOR UPDATE`;
    }
    return sessions.filter(Boolean);
  }

  async auditSessionEntry(
    tx: Prisma.TransactionClient,
    entry: {
      id: string;
      cash_session_id: string | null;
      direction: string;
      category: string;
      amount: unknown;
    },
    userId: string,
  ) {
    if (!entry.cash_session_id) return;
    await tx.cash_session_audit_logs.create({
      data: {
        cash_session_id: entry.cash_session_id,
        action: 'cash_entry_added',
        user_id: userId,
        action_details: {
          entry_id: entry.id,
          direction: entry.direction,
          category: entry.category,
          amount: Number(entry.amount),
        },
      },
    });
  }

  async movementResult(
    tx: Prisma.TransactionClient,
    walletId: string,
    entry: {
      id: string;
      direction: string;
      category: string;
      amount: unknown;
      occurred_at: Date;
    } | null,
  ) {
    const balance = await this.balance(tx, walletId);
    return {
      entry: entry && {
        id: entry.id,
        direction: entry.direction,
        category: entry.category,
        amount: Number(entry.amount),
        occurred_at: entry.occurred_at,
      },
      balance,
      negative: balance < 0,
    };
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
    const category = await this.resolveCategory(merchantId, dto);
    const allowed: readonly string[] = MANUAL_CASH_CATEGORIES[dto.direction];
    if (!allowed.includes(category)) {
      throw new BadRequestException(
        `Category ${category} cannot move money ${dto.direction}`,
      );
    }
    const isTransfer = category === 'pindah_dana';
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
        // Without the balance in the message: the expected cash stays hidden.
        if (dto.amount > (await this.balance(tx, walletId)) + 0.001) {
          throw new BadRequestException(
            'Uang di laci tidak cukup untuk kas keluar ini. Periksa nominalnya, atau catat dulu kas masuk yang belum dicatat.',
          );
        }
      }

      const transferId = isTransfer ? randomUUID() : undefined;
      const shared = {
        merchantId,
        outletId,
        amount: dto.amount,
        category,
        categoryId: dto.category_id,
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
                category,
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
        // A correction, and what it corrects, spend nothing of the day's limit.
        reverses_entry_id: null,
        reversed_by: { is: null },
        created_at: { gte: startOfBusinessDay() },
      },
      _sum: { amount: true },
    });
    const used = Number(today._sum.amount ?? 0);
    if (used + amount > limit + 0.001) {
      throw new BadRequestException(
        `Batas kas keluar harian terlampaui. Terpakai ${rupiah(used)}, batas ${rupiah(limit)}.`,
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
    if (!input.reversesEntryId && !directions.includes(input.direction)) {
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
          (existing.category_id ?? null) === (input.categoryId ?? null) &&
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
          category_id: input.categoryId ?? null,
          reverses_entry_id: input.reversesEntryId ?? null,
          note: input.note ?? null,
          client_ref: input.clientRef ?? null,
          created_by: input.userId ?? null,
          ...(input.occurredAt && { occurred_at: input.occurredAt }),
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
