import { Module } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { WalletsController } from './wallets.controller';
import { PaymentWalletsController } from './payment-wallets.controller';
import { WalletManageService } from './wallet-manage.service';
import { EntryCategoriesController } from './entry-categories.controller';
import { EntryCategoriesService } from './entry-categories.service';
import { WalletEntriesController } from './wallet-entries.controller';
import { EntryReversalService } from './entry-reversal.service';
import { DatabaseModule } from '../database';

@Module({
  imports: [DatabaseModule],
  controllers: [
    WalletsController,
    PaymentWalletsController,
    EntryCategoriesController,
    WalletEntriesController,
  ],
  providers: [
    WalletsService,
    WalletManageService,
    EntryCategoriesService,
    EntryReversalService,
  ],
  exports: [WalletsService],
})
export class WalletsModule {}
