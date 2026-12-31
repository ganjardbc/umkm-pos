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
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';
import { SuppliersService } from './suppliers.service';
import {
  CreateSupplierDto,
  PayablesQueryDto,
  SuppliersQueryDto,
  UpdateSupplierDto,
} from './dto/supplier.dto';

@ApiTags('Purchases')
@ApiBearerAuth()
@Controller('suppliers')
@UseGuards(PermissionGuard)
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'List suppliers (search by name or phone)' })
  findAll(
    @CurrentUser('merchant_id') merchantId: string,
    @Query() query: SuppliersQueryDto,
  ) {
    return this.suppliers.findAll(merchantId, query);
  }

  @Get('payables')
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'Unpaid amount per supplier' })
  payables(
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Query() query: PayablesQueryDto,
  ) {
    return this.suppliers.payables(merchantId, userId, query.outlet_id);
  }

  @Post()
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'Add a supplier' })
  create(
    @Body() dto: CreateSupplierDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.suppliers.create(merchantId, userId, dto);
  }

  @Patch(':id')
  @RequirePermission('purchase.create')
  @ApiOperation({ summary: 'Change or deactivate a supplier' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSupplierDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.suppliers.update(id, merchantId, userId, dto);
  }
}
