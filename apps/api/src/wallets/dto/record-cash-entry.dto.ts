import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MANUAL_CASH_CATEGORIES } from '../wallet.constants';
import type { EntryDirection } from '../wallet.constants';

export class RecordCashEntryDto {
  @IsIn(['in', 'out'])
  direction: EntryDirection;

  // Not needed with category_id, which brings its own.
  @ValidateIf((o: { category_id?: string }) => !o.category_id)
  @IsIn([...MANUAL_CASH_CATEGORIES.in, ...MANUAL_CASH_CATEGORIES.out])
  category:
    | (typeof MANUAL_CASH_CATEGORIES.in)[number]
    | (typeof MANUAL_CASH_CATEGORIES.out)[number];

  @IsOptional()
  @IsUUID()
  category_id?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999999999)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  // Required for pindah_dana only.
  @IsOptional()
  @IsString()
  @MaxLength(36)
  to_wallet_id?: string;

  // Sent by the app so a double tap records once.
  @IsOptional()
  @IsUUID()
  client_ref?: string;
}
