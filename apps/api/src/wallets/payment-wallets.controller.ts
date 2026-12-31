import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WalletManageService } from './wallet-manage.service';
import { SetPaymentWalletsDto } from './dto/wallet-manage.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

// The param is named outlet_id so PermissionGuard checks the role at that outlet.
@ApiTags('Wallets')
@ApiBearerAuth()
@Controller('outlets/:outlet_id/payment-wallets')
@UseGuards(PermissionGuard)
export class PaymentWalletsController {
  constructor(private readonly manage: WalletManageService) {}

  @Get()
  @RequirePermission('wallet.manage')
  @ApiOperation({ summary: 'Which wallet each payment method goes to' })
  findAll(
    @Param('outlet_id') outletId: string,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.manage.findPaymentWallets(outletId, merchantId, userId);
  }

  @Put()
  @RequirePermission('wallet.manage')
  @ApiOperation({ summary: 'Change where payment methods go' })
  update(
    @Param('outlet_id') outletId: string,
    @Body() dto: SetPaymentWalletsDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.manage.setPaymentWallets(outletId, merchantId, userId, dto);
  }
}
