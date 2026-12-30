import { IsOptional, IsUUID, IsBoolean, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { PaginationDto } from '../../common/dto/pagination.dto';

/**
 * DTO for finding all transactions with optional outlet filter
 */
export class FindAllTransactionsDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Search query for transaction ID or customer name',
    example: 'TRX-123',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by outlet ID',
    example: '550e8400-e29b-41d4-a716-446655440021',
  })
  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by cancellation status (true or false)',
    example: 'false',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  is_cancelled?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by order status (single or comma-separated list)',
    example: 'diterima,diproses,sampai',
  })
  @IsOptional()
  @IsString()
  order_status?: string;

  @ApiPropertyOptional({
    description: 'Filter by order source',
    example: 'customer_catalog',
  })
  @IsOptional()
  @IsString()
  order_source?: string;

  @ApiPropertyOptional({
    description: 'Filter by table ID',
    example: '550e8400-e29b-41d4-a716-446655440021',
  })
  @IsOptional()
  @IsUUID()
  table_id?: string;

  @ApiPropertyOptional({
    description:
      'Filter by payment method (cash, qris, debit, e-wallet, pending)',
    example: 'pending',
  })
  @IsOptional()
  @IsString()
  payment_method?: string;

  @ApiPropertyOptional({
    description:
      'Filter transactions created on or after this date (ISO string or YYYY-MM-DD)',
    example: '2026-12-29',
  })
  @IsOptional()
  @IsString()
  start_date?: string;

  @ApiPropertyOptional({
    description:
      'Filter transactions created on or before this date (ISO string or YYYY-MM-DD)',
    example: '2026-12-29',
  })
  @IsOptional()
  @IsString()
  end_date?: string;
}
