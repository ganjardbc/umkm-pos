import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { WALLET_CATEGORIES } from '../wallet.constants';
import type { EntryDirection } from '../wallet.constants';

// A label can sit under any hand-recorded category except a transfer.
const BASES = [...WALLET_CATEGORIES.in, ...WALLET_CATEGORIES.out].filter(
  (c) => c !== 'pindah_dana',
);

export class CreateEntryCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  @IsIn(['in', 'out'])
  direction: EntryDirection;

  @IsIn(BASES)
  base_category: string;
}

export class UpdateEntryCategoryDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name?: string;

  @IsOptional()
  @IsIn(BASES)
  base_category?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
