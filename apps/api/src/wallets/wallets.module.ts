import { Module } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { WalletsController } from './wallets.controller';
import { PaymentWalletsController } from './payment-wallets.controller';
import { WalletManageService } from './wallet-manage.service';
import { EntryCategoriesController } from './entry-categories.controller';
import { EntryCategoriesService } from './entry-categories.service';
import { WalletEntriesController } from './wallet-entries.controller';
import { EntryReversalService } from './entry-reversal.service';
import { CashFlowController } from './cash-flow.controller';
import { CashFlowService } from './cash-flow.service';
import { ExcelExportService } from '../common/services/excel-export.service';
import { DatabaseModule } from '../database';

@Module({
  imports: [DatabaseModule],
  controllers: [
    WalletsController,
    PaymentWalletsController,
    EntryCategoriesController,
    WalletEntriesController,
    CashFlowController,
  ],
  providers: [
    WalletsService,
    WalletManageService,
    EntryCategoriesService,
    EntryReversalService,
    CashFlowService,
    ExcelExportService,
  ],
  exports: [WalletsService, EntryReversalService],
})
export class WalletsModule {}
