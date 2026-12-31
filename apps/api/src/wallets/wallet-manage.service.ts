import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { WalletsService } from './wallets.service';
import {
  CreateWalletDto,
  SetPaymentWalletsDto,
  UpdateWalletDto,
} from './dto/wallet-manage.dto';

const MANAGE = 'wallet.manage';

@Injectable()
export class WalletManageService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
  ) {}

  async create(merchantId: string, userId: string, dto: CreateWalletDto) {
    const scope = await this.wallets.outletsWith(MANAGE, merchantId, userId);
    const name = this.cleanName(dto.name);
    if (dto.outlet_id) {
      await this.assertOutlet(dto.outlet_id, merchantId, scope);
    } else if (scope !== 'all') {
      throw new ForbiddenException('Only an owner can add a shared wallet');
    }
    if (dto.type === 'cash' && !dto.outlet_id) {
      throw new BadRequestException('A cash drawer needs an outlet');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.type === 'cash') {
        await this.assertNoOtherDrawer(tx, dto.outlet_id!);
      }
      return tx.wallets.create({
        data: {
          merchant_id: merchantId,
          outlet_id: dto.outlet_id ?? null,
          name,
          type: dto.type,
          created_by: userId,
          updated_by: userId,
        },
      });
    });
  }

  async update(
    walletId: string,
    merchantId: string,
    userId: string,
    dto: UpdateWalletDto,
  ) {
    const scope = await this.wallets.outletsWith(MANAGE, merchantId, userId);
    const found = await this.wallets.getScopedWallet(
      walletId,
      merchantId,
      scope,
    );
    const name = dto.name === undefined ? undefined : this.cleanName(dto.name);

    return this.prisma.$transaction(async (tx) => {
      // Same locks as money movements, so nothing lands while we check.
      const [sessionId] = await this.wallets.lockWallets(tx, [found]);
      const wallet = (await tx.wallets.findFirst({
        where: { id: walletId },
      }))!;
      const type = dto.type ?? wallet.type;
      const active = dto.is_active ?? wallet.is_active;
      const retyped = type !== wallet.type;
      const deactivated = wallet.is_active && !active;

      const isMapped = async () =>
        (await tx.outlet_payment_wallets.count({
          where: { wallet_id: walletId },
        })) > 0;

      if (retyped) {
        const used =
          (await tx.wallet_entries.count({
            where: { wallet_id: walletId },
          })) +
          (await tx.cash_sessions.count({ where: { wallet_id: walletId } }));
        if (used || (await isMapped())) {
          throw new BadRequestException(
            'Jenis wallet tidak bisa diubah setelah dipakai',
          );
        }
        if (type === 'cash' && !wallet.outlet_id) {
          throw new BadRequestException('A cash drawer needs an outlet');
        }
      }
      if (deactivated) {
        if (sessionId) {
          throw new BadRequestException('Laci masih dibuka');
        }
        if (await isMapped()) {
          throw new BadRequestException(
            'Wallet masih menjadi tujuan metode bayar',
          );
        }
        if ((await this.wallets.balance(tx, walletId)) !== 0) {
          throw new BadRequestException('Saldo wallet harus nol');
        }
      }
      // A new or returning drawer must be the outlet's only one.
      if (type === 'cash' && active && (retyped || !wallet.is_active)) {
        await this.assertNoOtherDrawer(tx, wallet.outlet_id!);
      }

      return tx.wallets.update({
        where: { id: walletId },
        data: {
          name,
          type,
          is_active: active,
          updated_by: userId,
          updated_at: new Date(),
        },
      });
    });
  }

  async findPaymentWallets(
    outletId: string,
    merchantId: string,
    userId: string,
  ) {
    const scope = await this.wallets.outletsWith(MANAGE, merchantId, userId);
    await this.assertOutlet(outletId, merchantId, scope);
    const rows = await this.prisma.outlet_payment_wallets.findMany({
      where: { outlet_id: outletId },
      select: {
        payment_method: true,
        wallet_id: true,
        wallets: { select: { name: true, type: true } },
      },
    });
    return rows.map(({ wallets, ...row }) => ({
      ...row,
      wallet_name: wallets.name,
      wallet_type: wallets.type,
    }));
  }

  /** Affects later sales only; a refund still returns to where the sale went. */
  async setPaymentWallets(
    outletId: string,
    merchantId: string,
    userId: string,
    dto: SetPaymentWalletsDto,
  ) {
    const scope = await this.wallets.outletsWith(MANAGE, merchantId, userId);
    await this.assertOutlet(outletId, merchantId, scope);
    const ids = [...new Set(dto.methods.map((m) => m.wallet_id))];
    const found = await this.prisma.wallets.findMany({
      where: {
        id: { in: ids },
        merchant_id: merchantId,
        OR: [{ outlet_id: outletId }, { outlet_id: null }],
      },
    });
    if (found.length !== ids.length) {
      throw new NotFoundException('Wallet not found at this outlet');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.wallets.lockWallets(tx, found);
      const wallets = await tx.wallets.findMany({
        where: { id: { in: ids }, is_active: true },
      });
      for (const { payment_method, wallet_id } of dto.methods) {
        const wallet = wallets.find((w) => w.id === wallet_id);
        if (!wallet) {
          throw new BadRequestException('Wallet is not active');
        }
        if ((payment_method === 'cash') !== (wallet.type === 'cash')) {
          throw new BadRequestException(
            'Tunai harus ke laci; metode lain ke rekening atau e-wallet',
          );
        }
        await tx.outlet_payment_wallets.upsert({
          where: {
            outlet_id_payment_method: { outlet_id: outletId, payment_method },
          },
          create: { outlet_id: outletId, payment_method, wallet_id },
          update: { wallet_id, updated_at: new Date() },
        });
      }
    });
    return this.findPaymentWallets(outletId, merchantId, userId);
  }

  private cleanName(name: string) {
    const clean = name.trim();
    if (!clean) throw new BadRequestException('Name is required');
    return clean;
  }

  private async assertOutlet(
    outletId: string,
    merchantId: string,
    scope: 'all' | string[],
  ) {
    const outlet = await this.prisma.outlets.findFirst({
      where: { id: outletId, merchant_id: merchantId },
    });
    if (!outlet) throw new NotFoundException('Outlet not found');
    if (scope !== 'all' && !scope.includes(outletId)) {
      throw new ForbiddenException('You do not have access to this outlet');
    }
  }

  // shortcut: one drawer per outlet until sales can name a drawer (stage 3c).
  private async assertNoOtherDrawer(
    tx: Prisma.TransactionClient,
    outletId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM outlets WHERE id = ${outletId} FOR UPDATE`;
    const drawers = await tx.wallets.count({
      where: { outlet_id: outletId, type: 'cash', is_active: true },
    });
    if (drawers) {
      throw new BadRequestException('Outlet ini sudah punya laci kasir');
    }
  }
}
