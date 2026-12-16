import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RefreshTokenDto {
  @ApiProperty({ description: 'Refresh token from login or the last refresh' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  refresh_token: string;
}
