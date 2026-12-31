import { Module } from '@nestjs/common';
import { CashSessionsService } from './cash-sessions.service';
import { CashSessionsController } from './cash-sessions.controller';
import { CashSessionsAutoCloseService } from './cash-sessions-auto-close.service';
import { DatabaseModule } from '../database';
import { WalletsModule } from '../wallets/wallets.module';

@Module({
  imports: [DatabaseModule, WalletsModule],
  controllers: [CashSessionsController],
  providers: [CashSessionsService, CashSessionsAutoCloseService],
  exports: [CashSessionsService],
})
export class CashSessionsModule {}
