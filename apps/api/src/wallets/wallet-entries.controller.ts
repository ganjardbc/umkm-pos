import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EntryReversalService } from './entry-reversal.service';
import { ReverseEntryDto } from './dto/reverse-entry.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Wallets')
@ApiBearerAuth()
@Controller('wallet-entries')
@UseGuards(PermissionGuard)
export class WalletEntriesController {
  constructor(private readonly reversals: EntryReversalService) {}

  // The service limits the outlet by the entry's wallet.
  @Post(':id/reverse')
  @RequirePermission('wallet.manage')
  @ApiOperation({ summary: 'Correct a wrong entry with an opposite one' })
  reverse(
    @Param('id') id: string,
    @Body() dto: ReverseEntryDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.reversals.reverse(id, merchantId, userId, dto.note);
  }
}
