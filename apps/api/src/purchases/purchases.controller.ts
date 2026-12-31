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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OutletFrom } from '../common/decorators/outlet-from.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';
import { PurchasesService } from './purchases.service';
import {
  CancelPurchaseDto,
  CreatePurchaseDto,
  PayPurchaseDto,
  PurchasesQueryDto,
} from './dto/purchase.dto';

@ApiTags('Purchases')
@ApiBearerAuth()
@Controller('purchases')
@UseGuards(PermissionGuard)
@OutletFrom('purchases')
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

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
