import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { DATE_ONLY } from '../../common/utils/business-day';

const MAX_AMOUNT = 999999999999;

export class PurchaseItemDto {
  @IsString()
  @MaxLength(36)
  product_id: string;

  // In the unit the product is sold in.
  @IsInt()
  @Min(1)
  @Max(1000000)
  qty: number;

  // What was paid for the whole line, not per piece.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  subtotal: number;
}

export class PurchasePaymentDto {
  @IsString()
  @MaxLength(36)
  wallet_id: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(MAX_AMOUNT)
  amount: number;

  // Backdating, for non-cash wallets only.
  @IsOptional()
  @IsISO8601()
  occurred_at?: string;
}

export class PayPurchaseDto extends PurchasePaymentDto {
  // Required: a double tap would otherwise pay twice.
  @IsUUID()
  client_ref: string;
}

export class LinkSpendingDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(36, { each: true })
  entry_ids: string[];
}

export class PurchasePriceDto {
  @IsString()
  @MaxLength(36)
  id: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  subtotal: number;
}

/** Only what is sent changes; null clears. Quantities need a cancel instead. */
export class UpdatePurchaseDto {
  @IsOptional()
  @IsString()
  @MaxLength(36)
  supplier_id?: string | null;

  @IsOptional()
  @Matches(DATE_ONLY)
  @IsDateString()
  due_on?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  invoice_no?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique((item: PurchasePriceDto) => item?.id)
  @ValidateNested({ each: true })
  @Type(() => PurchasePriceDto)
  items?: PurchasePriceDto[];
}

export class CancelPurchaseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason: string;
}

export class CreatePurchaseDto {
  @IsString()
  @MaxLength(36)
  outlet_id: string;

  @ApiPropertyOptional({ description: 'Required when not fully paid' })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  supplier_id?: string;

  @Matches(DATE_ONLY)
  @IsDateString()
  purchased_on: string;

  @IsOptional()
  @Matches(DATE_ONLY)
  @IsDateString()
  due_on?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  invoice_no?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((item: PurchaseItemDto) => item?.product_id)
  @ValidateNested({ each: true })
  @Type(() => PurchaseItemDto)
  items: PurchaseItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PurchasePaymentDto)
  payment?: PurchasePaymentDto;

  // Stock spending already in the ledger that paid (part of) this purchase.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(36, { each: true })
  entry_ids?: string[];

  // Required: a double tap would otherwise add the stock twice.
  @IsUUID()
  client_ref: string;
}

export class PurchaseCostQueryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  product_id: string;
}

export class UnlinkedSpendingQueryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  outlet_id: string;

  @Matches(DATE_ONLY)
  @IsDateString()
  date_from: string;

  @IsOptional()
  @Matches(DATE_ONLY)
  @IsDateString()
  date_to?: string;
}

export class PurchaseReportDto {
  @Matches(DATE_ONLY)
  @IsDateString()
  date_from: string;

  @Matches(DATE_ONLY)
  @IsDateString()
  date_to: string;

  @IsOptional()
  @IsUUID()
  outlet_id?: string;
}

export class PurchasesQueryDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @MaxLength(36)
  outlet_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(36)
  supplier_id?: string;

  @ApiPropertyOptional({ description: 'open = anything still owed' })
  @IsOptional()
  @IsIn(['open', 'overdue', 'paid', 'cancelled'])
  status?: 'open' | 'overdue' | 'paid' | 'cancelled';

  @IsOptional()
  @Matches(DATE_ONLY)
  @IsDateString()
  date_from?: string;

  @IsOptional()
  @Matches(DATE_ONLY)
  @IsDateString()
  date_to?: string;
}
