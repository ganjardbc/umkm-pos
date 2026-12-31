import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';
import { ExcelExportService } from '../common/services/excel-export.service';
import { PurchaseReportDto } from './dto/purchase.dto';
import { PurchaseReportService } from './purchase-report.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(PermissionGuard)
export class PurchaseReportController {
  constructor(
    private readonly reports: PurchaseReportService,
    private readonly excel: ExcelExportService,
  ) {}

  @Get('purchases')
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'Purchases per supplier and per product' })
  report(
    @Query() query: PurchaseReportDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.reports.report(merchantId, userId, query);
  }

  // Also limited to outlets with purchase.read by the service.
  @Get('export/purchases')
  @RequirePermission('report.export')
  @ApiOperation({ summary: 'Export purchased items as Excel file' })
  async export(
    @Query() query: PurchaseReportDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ) {
    const rows = await this.reports.rows(merchantId, userId, query);
    this.excel.exportToExcel(
      rows,
      `Pembelian_${query.date_from}_${query.date_to}`,
      'Pembelian',
      res,
    );
  }
}
