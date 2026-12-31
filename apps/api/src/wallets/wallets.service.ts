import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  ENTRY_CATEGORIES,
  EntryCategory,
  EntryDirection,
} from './wallet.constants';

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

  /** Ledger balance: everything in minus everything out. */
  async balance(tx: Prisma.TransactionClient, walletId: string) {
    const sums = await tx.wallet_entries.groupBy({
      by: ['direction'],
      where: { wallet_id: walletId },
      _sum: { amount: true },
    });
    const total = sums.reduce(
      (acc, s) =>
        acc + (s.direction === 'in' ? 1 : -1) * Number(s._sum.amount ?? 0),
      0,
    );
    return Math.round(total * 100) / 100;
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
