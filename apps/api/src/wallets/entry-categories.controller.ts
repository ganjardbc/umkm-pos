import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EntryCategoriesService } from './entry-categories.service';
import {
  CreateEntryCategoryDto,
  UpdateEntryCategoryDto,
} from './dto/entry-category.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Wallets')
@ApiBearerAuth()
@Controller('entry-categories')
@UseGuards(PermissionGuard)
export class EntryCategoriesController {
  constructor(private readonly categories: EntryCategoriesService) {}

  @Get()
  @RequirePermission('wallet.read', 'cash_session.update')
  @ApiOperation({ summary: 'Custom money categories of the merchant' })
  findAll(@CurrentUser('merchant_id') merchantId: string) {
    return this.categories.findAll(merchantId);
  }

  @Post()
  @RequirePermission('wallet.manage')
  @ApiOperation({ summary: 'Add a category' })
  create(
    @Body() dto: CreateEntryCategoryDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.categories.create(merchantId, userId, dto);
  }

  @Patch(':id')
  @RequirePermission('wallet.manage')
  @ApiOperation({ summary: 'Rename or deactivate a category' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateEntryCategoryDto,
    @CurrentUser('merchant_id') merchantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.categories.update(id, merchantId, userId, dto);
  }
}
