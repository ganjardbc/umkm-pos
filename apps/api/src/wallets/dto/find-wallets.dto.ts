import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class FindWalletsDto {
  // Required: PermissionGuard scopes the check to this outlet.
  @ApiProperty()
  @IsUUID()
  outlet_id: string;
}
