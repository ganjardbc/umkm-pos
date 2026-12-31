import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WalletsService } from './wallets.service';
import { FindWalletsDto } from './dto/find-wallets.dto';
import { RecordCashEntryDto } from './dto/record-cash-entry.dto';
import { WalletBalancesDto, WalletEntriesDto } from './dto/wallet-queries.dto';
import {
  AdjustBalanceDto,
  CreateMovementDto,
} from './dto/wallet-movements.dto';
import { OutletFrom } from '../common/decorators/outlet-from.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Wallets')
@ApiBearerAuth()
@Controller('wallets')
@UseGuards(PermissionGuard)
@OutletFrom('wallets')
export class WalletsController {
  constructor(private readonly walletsService: WalletsService) {}

  @Get()
  @RequirePermission('cash_session.read', 'transaction.cancel')
  @ApiOperation({ summary: 'List wallets usable at an outlet (no balances)' })
  findAll(
    @Query() query: FindWalletsDto,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.walletsService.findForOutlet(query.outlet_id, merchantId);
  }

  @Get('balances')
  @RequirePermission('wallet.read')
  @ApiOperation({ summary: 'Wallets the user may read, with balances' })
  findBalances(
    @Query() query: WalletBalancesDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.walletsService.findBalances(
      merchantId,
      userId,
      query.outlet_id,
    );
  }

  @Get(':id/entries')
  @RequirePermission('wallet.read')
  @ApiOperation({ summary: 'Ledger of one wallet, newest first' })
  findEntries(
    @Param('id') id: string,
    @Query() query: WalletEntriesDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.walletsService.findEntries(id, merchantId, userId, query);
  }

  @Post(':id/movements')
  @RequirePermission('wallet.create')
  @ApiOperation({ summary: 'Record income, expense or a transfer' })
  createMovement(
    @Param('id') id: string,
    @Body() dto: CreateMovementDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.walletsService.createMovement(id, merchantId, userId, dto);
  }

  @Post(':id/adjust')
  @RequirePermission('wallet.create')
  @ApiOperation({ summary: 'Set a wallet to its really counted balance' })
  adjustBalance(
    @Param('id') id: string,
    @Body() dto: AdjustBalanceDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.walletsService.adjustBalance(id, merchantId, userId, dto);
  }

  @Post(':id/entries')
  @RequirePermission('cash_session.update')
  @ApiOperation({ summary: 'Record cash put into or taken out of a drawer' })
  recordCashEntry(
    @Param('id') id: string,
    @Body() dto: RecordCashEntryDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.walletsService.recordCashEntry(id, merchantId, userId, dto);
  }
}
