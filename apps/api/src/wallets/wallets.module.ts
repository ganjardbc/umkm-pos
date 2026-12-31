import { Module } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { WalletsController } from './wallets.controller';
import { PaymentWalletsController } from './payment-wallets.controller';
import { WalletManageService } from './wallet-manage.service';
import { EntryCategoriesController } from './entry-categories.controller';
import { EntryCategoriesService } from './entry-categories.service';
import { DatabaseModule } from '../database';

@Module({
  imports: [DatabaseModule],
  controllers: [
    WalletsController,
    PaymentWalletsController,
    EntryCategoriesController,
  ],
  providers: [WalletsService, WalletManageService, EntryCategoriesService],
  exports: [WalletsService],
})
export class WalletsModule {}
