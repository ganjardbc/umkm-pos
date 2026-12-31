import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CashFlowService } from './cash-flow.service';
import { CashFlowDto } from './dto/cash-flow.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';
import { ExcelExportService } from '../common/services/excel-export.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(PermissionGuard)
export class CashFlowController {
  constructor(
    private readonly cashFlow: CashFlowService,
    private readonly excel: ExcelExportService,
  ) {}

  @Get('cash-flow')
  @RequirePermission('wallet.read')
  @ApiOperation({ summary: 'Money in and out per wallet and category (WIB)' })
  report(
    @Query() query: CashFlowDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.cashFlow.report(merchantId, userId, query);
  }

  // Also limited to readable wallets by the service.
  @Get('export/cash-flow')
  @RequirePermission('report.export')
  @ApiOperation({ summary: 'Export the cash flow as Excel file' })
  async export(
    @Query() query: CashFlowDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ) {
    const rows = await this.cashFlow.rows(merchantId, userId, query);
    this.excel.exportToExcel(
      rows,
      `Arus_Kas_${query.date_from}_${query.date_to}`,
      'Arus Kas',
      res,
    );
  }
}
