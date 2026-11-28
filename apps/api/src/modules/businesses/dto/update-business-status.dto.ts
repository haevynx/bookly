import { ApiProperty } from '@nestjs/swagger';
import { BusinessStatus } from '@bookly/shared-types';
import { IsEnum } from 'class-validator';

export class UpdateBusinessStatusDto {
  @ApiProperty({ enum: BusinessStatus })
  @IsEnum(BusinessStatus)
  status: BusinessStatus;
}
