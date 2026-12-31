import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { DATE_ONLY } from '../../common/utils/business-day';

export class WalletBalancesDto {
  // Omitted: every wallet the user may read.
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  // For the management screen, to bring a wallet back.
  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsIn(['true', 'false'])
  include_inactive?: string;
}

export class WalletEntriesDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'WIB business day, YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_ONLY)
  date_from?: string;

  @ApiPropertyOptional({ description: 'WIB business day, YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_ONLY)
  date_to?: string;
}
