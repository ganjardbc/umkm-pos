import { IsDateString, IsOptional, IsUUID, Matches } from 'class-validator';
import { DATE_ONLY } from '../../common/utils/business-day';

export class CashFlowDto {
  @Matches(DATE_ONLY)
  @IsDateString()
  date_from: string;

  @Matches(DATE_ONLY)
  @IsDateString()
  date_to: string;

  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  @IsOptional()
  @IsUUID()
  wallet_id?: string;
}
