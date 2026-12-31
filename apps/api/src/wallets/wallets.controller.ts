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
  // shortcut: shift.read becomes cash_session.read when the codes are renamed (A8).
  @RequirePermission('shift.read', 'transaction.cancel')
  @ApiOperation({ summary: 'List wallets usable at an outlet (no balances)' })
  findAll(
    @Query() query: FindWalletsDto,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.walletsService.findForOutlet(query.outlet_id, merchantId);
  }

  @Post(':id/entries')
  // shortcut: shift.update becomes cash_session.update in A8.
  @RequirePermission('shift.update')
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
