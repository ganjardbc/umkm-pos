import {
  IsIn,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { WALLET_CATEGORIES } from '../wallet.constants';
import type { EntryCategory, EntryDirection } from '../wallet.constants';

const MAX_AMOUNT = 999999999999;

export class CreateMovementDto {
  @IsIn(['in', 'out'])
  direction: EntryDirection;

  // Not needed with category_id, which brings its own.
  @ValidateIf((o: { category_id?: string }) => !o.category_id)
  @IsIn([...WALLET_CATEGORIES.in, ...WALLET_CATEGORIES.out])
  category: EntryCategory;

  @IsOptional()
  @IsUUID()
  category_id?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(MAX_AMOUNT)
  amount: number;

  // Required for pindah_dana only.
  @IsOptional()
  @IsString()
  @MaxLength(36)
  to_wallet_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  // Backdating, for non-cash wallets only.
  @IsOptional()
  @IsISO8601()
  occurred_at?: string;

  // Sent by the app so a double tap records once.
  @IsOptional()
  @IsUUID()
  client_ref?: string;
}

export class AdjustBalanceDto {
  // What is really there; the server records the difference.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  actual_balance: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsOptional()
  @IsUUID()
  client_ref?: string;
}
