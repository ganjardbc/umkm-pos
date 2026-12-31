import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNumber,
  Max,
  Min,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateOutletDto {
  @ApiProperty({
    example: 'main-branch',
    description: 'Unique slug per merchant',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'slug must only contain lowercase letters, numbers and hyphens',
  })
  slug: string;

  @ApiProperty({ example: 'Main Branch', description: 'Outlet name' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({
    example: 'Jl. Sudirman No. 1',
    description: 'Physical location / address',
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    example: 'DEMO123',
    description: 'Secret code used by guest session flow',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  guest_session_secret?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/outlet-logo.png',
    description: 'Logo URL',
  })
  @IsOptional()
  @IsString()
  logo?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Whether the outlet is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Whether cashiers must open the drawer before selling',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  cash_session_required?: boolean;

  @ApiPropertyOptional({
    example: true,
    description:
      'Whether orders are tracked step by step. false = a paid order is completed at once',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  order_tracking_enabled?: boolean;

  @ApiPropertyOptional({
    example: 500000,
    description:
      'Max total cash-out per day (excluding refunds). null = no limit',
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999999999.99)
  cash_out_daily_limit?: number | null;

  @ApiPropertyOptional({
    example: '23:00',
    description:
      'HH:mm (server time). An open drawer closes automatically. null = off',
    nullable: true,
  })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'auto_close_time must be HH:mm',
  })
  auto_close_time?: string | null;
}
