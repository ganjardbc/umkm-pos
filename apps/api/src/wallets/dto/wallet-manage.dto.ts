import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PAYMENT_METHODS, WALLET_TYPES } from '../wallet.constants';

export class CreateWalletDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsIn([...WALLET_TYPES])
  type: (typeof WALLET_TYPES)[number];

  // Omitted: shared by every outlet (owner only, not for cash).
  @IsOptional()
  @IsUUID()
  outlet_id?: string;
}

export class UpdateWalletDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsIn([...WALLET_TYPES])
  type?: (typeof WALLET_TYPES)[number];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

class PaymentWalletDto {
  @IsIn([...PAYMENT_METHODS])
  payment_method: string;

  @IsUUID()
  wallet_id: string;
}

export class SetPaymentWalletsDto {
  // Only the methods listed change.
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => PaymentWalletDto)
  methods: PaymentWalletDto[];
}
