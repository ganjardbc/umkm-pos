import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { CancelTransactionDto } from './dto/cancel-transaction.dto';
import { FindAllTransactionsDto } from './dto/find-all-transactions.dto';
import { UpdateTransactionStatusDto } from './dto/update-transaction-status.dto';
import { PayTransactionDto } from './dto/pay-transaction.dto';
import { AddTransactionItemsDto } from './dto/add-transaction-items.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { OutletFrom } from '../common/decorators/outlet-from.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Transactions')
@ApiBearerAuth()
@Controller('transactions')
@UseGuards(PermissionGuard)
@OutletFrom('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @RequirePermission('transaction.create')
  @ApiOperation({ summary: 'Create a new transaction (POS checkout) — atomic' })
  @ApiResponse({
    status: 201,
    description: 'Transaction created successfully with items',
  })
  @ApiResponse({
    status: 400,
    description: 'Insufficient stock, invalid items, or shift not available',
  })
  @ApiResponse({
    status: 403,
    description: 'User not a participant in shift or insufficient permissions',
  })
  @ApiResponse({
    status: 404,
    description: 'Product, outlet, or shift not found',
  })
  create(
    @Body() dto: CreateTransactionDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.transactionsService.create(dto, merchantId, userId);
  }

  @Get()
  @RequirePermission('transaction.read')
  @ApiOperation({
    summary: 'List all transactions (merchant-scoped, optionally by outlet)',
  })
  @ApiResponse({
    status: 200,
    description: 'Return all transactions with items',
  })
  findAll(
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
    @Query() query: FindAllTransactionsDto,
  ) {
    return this.transactionsService.findAll(
      merchantId,
      userId,
      query.outlet_id,
      query.is_cancelled,
      query,
      query.order_status,
      query.order_source,
      query.table_id,
      query.search,
      query.payment_method,
      query.start_date,
      query.end_date,
    );
  }

  @Get(':id')
  @RequirePermission('transaction.read')
  @ApiOperation({
    summary: 'Get transaction by ID (merchant-scoped, includes items)',
  })
  @ApiResponse({
    status: 200,
    description: 'Return transaction details with items',
  })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  findOne(
    @Param('id') id: string,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.transactionsService.findOne(id, merchantId, userId);
  }

  @Post(':id/cancel')
  @RequirePermission('transaction.cancel')
  @ApiOperation({ summary: 'Cancel a transaction and restore stock' })
  @ApiResponse({
    status: 200,
    description: 'Transaction cancelled successfully with stock restored',
  })
  @ApiResponse({ status: 400, description: 'Transaction already cancelled' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelTransactionDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.transactionsService.cancel(id, merchantId, userId, dto);
  }

  @Patch(':id/status')
  @RequirePermission('transaction.update_status')
  @ApiOperation({
    summary: 'Update order status for customer catalog transactions',
  })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTransactionStatusDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.transactionsService.updateStatus(id, dto, merchantId, userId);
  }

  @Patch(':id/pay')
  @RequirePermission('transaction.create')
  @ApiOperation({
    summary: 'Pay a previously unpaid transaction — deducts stock',
  })
  pay(
    @Param('id') id: string,
    @Body() dto: PayTransactionDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.transactionsService.payTransaction(id, dto, merchantId, userId);
  }

  @Patch(':id/items')
  @RequirePermission('transaction.create')
  @ApiOperation({
    summary: 'Add items to an existing, unpaid, not-yet-completed order',
  })
  addItems(
    @Param('id') id: string,
    @Body() dto: AddTransactionItemsDto,
    @CurrentUser('merchant_id') merchantId: string,
  ) {
    return this.transactionsService.addItemsToCatalogOrder(
      id,
      dto.items,
      merchantId,
    );
  }
}
