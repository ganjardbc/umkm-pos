import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database';
import { WalletsModule } from '../wallets/wallets.module';
import { StockModule } from '../stock/stock.module';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  imports: [DatabaseModule, WalletsModule, StockModule],
  controllers: [PurchasesController, SuppliersController],
  providers: [PurchasesService, SuppliersService],
})
export class PurchasesModule {}
