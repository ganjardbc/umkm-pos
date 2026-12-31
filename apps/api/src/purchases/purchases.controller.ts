import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OutletFrom } from '../common/decorators/outlet-from.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';
import { PurchaseReportService } from './purchase-report.service';
import { PurchasesService } from './purchases.service';
import {
  CancelPurchaseDto,
  CreatePurchaseDto,
  LinkSpendingDto,
  PayPurchaseDto,
  PurchaseCostQueryDto,
  PurchasesQueryDto,
  UnlinkedSpendingQueryDto,
  UpdatePurchaseDto,
} from './dto/purchase.dto';

@ApiTags('Purchases')
@ApiBearerAuth()
@Controller('purchases')
@UseGuards(PermissionGuard)
@OutletFrom('purchases')
export class PurchasesController {
  constructor(
    private readonly purchases: PurchasesService,
    private readonly reports: PurchaseReportService,
  ) {}

  @Get()
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'List purchases, newest first' })
  findAll(
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Query() query: PurchasesQueryDto,
  ) {
    return this.purchases.findAll(merchantId, userId, query);
  }

  @Get('cost')
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'What the average cost of a product rests on' })
  costBasis(
    @CurrentUser('merchant_id') merchantId: string,
    @Query() query: PurchaseCostQueryDto,
  ) {
    return this.purchases.costBasis(merchantId, query.product_id);
  }

  @Get('price-history')
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'Last prices paid for a product' })
  priceHistory(
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Query() query: PurchaseCostQueryDto,
  ) {
    return this.reports.priceHistory(merchantId, userId, query.product_id);
  }

  @Get('unlinked-spending')
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'Stock spending that belongs to no purchase' })
  unlinkedSpending(
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Query() query: UnlinkedSpendingQueryDto,
  ) {
    return this.purchases.unlinkedSpending(merchantId, userId, query);
  }

  @Get(':id')
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'Purchase with its items and payments' })
  findOne(
    @Param('id') id: string,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.purchases.findOne(id, merchantId);
  }

  // Paying also needs wallet.create, which the service checks.
  @Post()
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'Record received goods, paid or not' })
  create(
    @Body() dto: CreatePurchaseDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchases.create(merchantId, userId, dto);
  }

  @Patch(':id')
  @RequirePermission('purchase.manage')
  @ApiOperation({ summary: 'Correct the supplier, notes or prices' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchases.update(id, merchantId, userId, dto);
  }

  // Also needs wallet.create, which the service checks.
  @Post(':id/payments')
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'Pay all or part of what is owed' })
  payDebt(
    @Param('id') id: string,
    @Body() dto: PayPurchaseDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchases.payDebt(id, merchantId, userId, dto);
  }

  // No money moves: the spending was recorded before.
  @Post(':id/link-spending')
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'Count recorded stock spending as payment' })
  linkSpending(
    @Param('id') id: string,
    @Body() dto: LinkSpendingDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchases.linkSpending(id, merchantId, userId, dto.entry_ids);
  }

  // With payments to undo it also needs wallet.manage, checked by the service.
  @Post(':id/cancel')
  @RequirePermission('purchase.manage')
  @ApiOperation({ summary: 'Undo a purchase: stock, cost and payments' })
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelPurchaseDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.purchases.cancel(id, merchantId, userId, dto.reason);
  }
}
