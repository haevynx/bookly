import { ApiProperty } from '@nestjs/swagger';
import { WaitlistStatus } from '@bookly/shared-types';
import { IsEnum } from 'class-validator';

export class UpdateWaitlistStatusDto {
  @ApiProperty({ enum: WaitlistStatus })
  @IsEnum(WaitlistStatus)
  status: WaitlistStatus;
}
