import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

const MONEY = { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 };
const MAX_MONEY = 999999999999.99;

export class OpenCashSessionDto {
  @ApiProperty()
  @IsUUID()
  outlet_id: string;

  @ApiProperty({ example: 200000 })
  @IsNumber(MONEY)
  @Min(0)
  @Max(MAX_MONEY)
  opening_cash: number;

  @ApiPropertyOptional({ description: 'Drawer; defaults to the cash wallet' })
  @IsOptional()
  @IsUUID()
  wallet_id?: string;
}

export class CloseCashSessionDto {
  @ApiProperty({ example: 195000, description: 'Cash counted in the drawer' })
  @IsNumber(MONEY)
  @Min(0)
  @Max(MAX_MONEY)
  closing_cash: number;
}

export class QueryCashSessionsDto extends PaginationDto {
  // Required: PermissionGuard scopes the check to this outlet.
  @ApiProperty()
  @IsUUID()
  outlet_id: string;

  @ApiPropertyOptional({ enum: ['open', 'closed'] })
  @IsOptional()
  @IsIn(['open', 'closed'])
  status?: 'open' | 'closed';

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Who opened the session' })
  @IsOptional()
  @IsUUID()
  user_id?: string;

  @ApiPropertyOptional({ description: 'Only sessions of this drawer' })
  @IsOptional()
  @IsUUID()
  wallet_id?: string;

  @ApiPropertyOptional({ description: 'Search by opener name' })
  @IsOptional()
  @IsString()
  search?: string;
}
