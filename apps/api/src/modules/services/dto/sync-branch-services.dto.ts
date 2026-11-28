import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class BranchServiceItemDto {
  @ApiProperty()
  @IsUUID('4')
  serviceId: string;

  @ApiProperty({ default: true })
  @IsBoolean()
  isAvailable: boolean;

  @ApiPropertyOptional({ example: 150000, minimum: 0, nullable: true })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceOverrideAmount?: number | null;

  @ApiPropertyOptional({ example: 35, minimum: 5, maximum: 480, nullable: true })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(480)
  durationOverrideMinutes?: number | null;
}

export class SyncBranchServicesDto {
  @ApiProperty({ type: [BranchServiceItemDto] })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => BranchServiceItemDto)
  items: BranchServiceItemDto[];
}
