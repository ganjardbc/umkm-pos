import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  DefaultValuePipe,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CashSessionsService } from './cash-sessions.service';
import {
  CloseCashSessionDto,
  OpenCashSessionDto,
  QueryCashSessionsDto,
} from './dto/cash-sessions.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { OutletFrom } from '../common/decorators/outlet-from.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Cash Sessions')
@ApiBearerAuth()
@Controller('cash-sessions')
@UseGuards(PermissionGuard)
@OutletFrom('cash_sessions')
export class CashSessionsController {
  constructor(private readonly service: CashSessionsService) {}

  @Get('outlet/:outlet_id/active')
  @RequirePermission('cash_session.read')
  @ApiOperation({ summary: 'Drawer status of an outlet' })
  getActive(
    @Param('outlet_id') outletId: string,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Query('wallet_id', new ParseUUIDPipe({ optional: true }))
    walletId?: string,
  ) {
    return this.service.getActive(outletId, merchantId, userId, walletId);
  }

  @Get('outlet/:outlet_id/daily-report')
  @RequirePermission('cash_session.read')
  @ApiOperation({ summary: 'Sessions of one business day' })
  getDailyReport(
    @Param('outlet_id') outletId: string,
    @Query('date') date: string,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.service.getDailyReport(outletId, merchantId, date);
  }

  @Get()
  @RequirePermission('cash_session.read')
  @ApiOperation({ summary: 'Session history of an outlet' })
  findAll(
    @Query() query: QueryCashSessionsDto,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.service.findAll(merchantId, query);
  }

  @Post()
  @RequirePermission('cash_session.create')
  @ApiOperation({ summary: 'Open the drawer' })
  open(
    @Body() dto: OpenCashSessionDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.open(
      dto.outlet_id,
      dto.opening_cash,
      merchantId,
      userId,
      dto.wallet_id,
    );
  }

  @Get(':id')
  @RequirePermission('cash_session.read')
  @ApiOperation({ summary: 'Session detail' })
  findOne(
    @Param('id') id: string,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.findOne(id, merchantId, userId);
  }

  @Patch(':id/close')
  @RequirePermission('cash_session.update')
  @ApiOperation({ summary: 'Close the drawer with the counted cash' })
  close(
    @Param('id') id: string,
    @Body() dto: CloseCashSessionDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.close(id, merchantId, userId, dto.closing_cash);
  }

  @Get(':id/audit-log')
  @RequirePermission('cash_session.read')
  @ApiOperation({ summary: 'Audit trail of a session' })
  getAuditLog(
    @Param('id') id: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.service.getAuditLog(id, merchantId, limit, offset);
  }
}
