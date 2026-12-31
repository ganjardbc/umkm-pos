import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { REAL_COUNT, WalletsService } from './wallets.service';
import type { EntryCategory, EntryDirection } from './wallet.constants';

// Sales and refunds are undone by cancelling the transaction; a count result
// is undone by counting again.
const NOT_REVERSIBLE = ['penjualan', 'refund', 'selisih_kas'];

const opposite = (direction: string): EntryDirection =>
  direction === 'in' ? 'out' : 'in';

@Injectable()
export class EntryReversalService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
  ) {}

  /** Undoes a wrong entry with an opposite one; nothing is edited or deleted. */
  async reverse(
    entryId: string,
    merchantId: string,
    userId: string,
    note?: string,
  ) {
    const found = await this.prisma.wallet_entries.findFirst({
      where: { id: entryId, merchant_id: merchantId },
    });
    if (!found) throw new NotFoundException('Entry not found');
    if (found.reverses_entry_id) {
      throw new BadRequestException('Catatan koreksi tidak bisa dikoreksi');
    }
    if (NOT_REVERSIBLE.includes(found.category)) {
      throw new BadRequestException(
        'Catatan ini tidak bisa dikoreksi. Batalkan transaksinya atau hitung ulang laci.',
      );
    }
    // Both sides of a transfer are undone together.
    const originals = found.transfer_id
      ? await this.prisma.wallet_entries.findMany({
          where: {
            merchant_id: merchantId,
            transfer_id: found.transfer_id,
            reverses_entry_id: null,
          },
        })
      : [found];

    const scope = await this.wallets.outletsWith(
      'wallet.manage',
      merchantId,
      userId,
    );
    const wallets = await Promise.all(
      originals.map((o) =>
        this.wallets.getScopedWallet(o.wallet_id, merchantId, scope),
      ),
    );
    const inactive = wallets.find((w) => w.is_active === false);
    if (inactive) {
      throw new BadRequestException(
        `${inactive.name} sudah nonaktif. Aktifkan dulu untuk mengoreksi.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const openSessions = await this.wallets.lockWallets(tx, wallets);
      const done = await tx.wallet_entries.count({
        where: { reverses_entry_id: { in: originals.map((o) => o.id) } },
      });
      if (done) throw new ConflictException('Catatan ini sudah dikoreksi');

      let result: Prisma.PromiseReturnType<WalletsService['recordEntry']> =
        null;
      for (const [i, original] of originals.entries()) {
        const countedBy = await this.countedSince(tx, wallets[i], original);
        const shared = {
          merchantId,
          walletId: original.wallet_id,
          outletId: original.outlet_id ?? undefined,
          amount: Number(original.amount),
          userId,
        };
        const reversal = (await this.wallets.recordEntry(tx, {
          ...shared,
          direction: opposite(original.direction),
          category: original.category as EntryCategory,
          categoryId: original.category_id ?? undefined,
          note: note?.trim() || 'Koreksi',
          reversesEntryId: original.id,
          // Only the running session may change; a closed one stays as counted.
          linkSession:
            original.cash_session_id !== null &&
            openSessions.includes(original.cash_session_id),
        }))!;
        await this.wallets.auditSessionEntry(tx, reversal, userId);
        // The count already absorbed the mistake: offset it, so the balance
        // is not corrected twice.
        if (countedBy) {
          await this.wallets.recordEntry(tx, {
            ...shared,
            direction: original.direction as EntryDirection,
            category: countedBy,
            note: 'Penyeimbang koreksi',
            reversesEntryId: reversal.id,
            linkSession: false,
          });
        }
        if (original.id === entryId) result = reversal;
      }
      return this.wallets.movementResult(tx, found.wallet_id, result);
    });
  }

  /**
   * How the wallet's balance was counted after the entry, if it was.
   * shortcut: a count that matched the ledger leaves no trace on a wallet
   * without sessions; record counts if that ever matters.
   */
  private async countedSince(
    tx: Prisma.TransactionClient,
    wallet: { id: string; type: string },
    original: { id: string; occurred_at: Date },
  ): Promise<EntryCategory | null> {
    const at = original.occurred_at;
    if (wallet.type === 'cash') {
      const session = await tx.cash_sessions.findFirst({
        where: {
          wallet_id: wallet.id,
          OR: [
            { opened_at: { gt: at } },
            { closed_at: { gte: at }, closing_cash: { not: null } },
          ],
        },
      });
      if (session) return 'selisih_kas';
    }
    const counted = await tx.wallet_entries.findFirst({
      where: {
        wallet_id: wallet.id,
        ...REAL_COUNT,
        id: { not: original.id },
        occurred_at: { gte: at },
      },
    });
    return counted ? 'penyesuaian_saldo' : null;
  }
}
