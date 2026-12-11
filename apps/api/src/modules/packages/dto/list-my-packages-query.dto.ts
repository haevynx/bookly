import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class ListMyPackagesQueryDto {
  @ApiPropertyOptional({ description: 'Filter packages by business UUID' })
  @IsOptional()
  @IsUUID('4')
  businessId?: string;

  @ApiPropertyOptional({
    description: 'Return only active packages with remaining sessions and valid expiry',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  usableOnly?: boolean;
}
