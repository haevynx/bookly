import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

export class OperatingHourItemDto {
  @ApiProperty({ minimum: 0, maximum: 6, description: '0 = Sun .. 6 = Sat' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @ApiPropertyOptional({ example: '09:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM_REGEX, { message: 'openTime must be HH:mm (00:00..24:00)' })
  openTime?: string | null;

  @ApiPropertyOptional({ example: '21:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM_REGEX, { message: 'closeTime must be HH:mm (00:00..24:00)' })
  closeTime?: string | null;

  @ApiProperty({ default: false })
  @IsBoolean()
  isClosed: boolean;
}

export class UpsertOperatingHoursDto {
  @ApiProperty({ type: [OperatingHourItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => OperatingHourItemDto)
  items: OperatingHourItemDto[];
}
