import { Module } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { WalletsController } from './wallets.controller';
import { PaymentWalletsController } from './payment-wallets.controller';
import { WalletManageService } from './wallet-manage.service';
import { DatabaseModule } from '../database';

@Module({
  imports: [DatabaseModule],
  controllers: [WalletsController, PaymentWalletsController],
  providers: [WalletsService, WalletManageService],
  exports: [WalletsService],
})
export class WalletsModule {}
