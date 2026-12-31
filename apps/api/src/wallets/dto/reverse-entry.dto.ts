import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReverseEntryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}
