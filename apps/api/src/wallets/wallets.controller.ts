import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WalletsService } from './wallets.service';
import { FindWalletsDto } from './dto/find-wallets.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Wallets')
@ApiBearerAuth()
@Controller('wallets')
@UseGuards(PermissionGuard)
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
}
