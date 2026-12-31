import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database';
import { WalletsModule } from '../wallets/wallets.module';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  imports: [DatabaseModule, WalletsModule],
  controllers: [SuppliersController],
  providers: [SuppliersService],
})
export class PurchasesModule {}
