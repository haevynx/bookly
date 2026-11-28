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

export class StaffScheduleItemDto {
  @ApiProperty({ minimum: 0, maximum: 6, description: '0 = Sun .. 6 = Sat' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @ApiPropertyOptional({ example: '09:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM_REGEX, { message: 'startTime must be HH:mm' })
  startTime?: string | null;

  @ApiPropertyOptional({ example: '20:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM_REGEX, { message: 'endTime must be HH:mm' })
  endTime?: string | null;

  @ApiPropertyOptional({ example: '12:00', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(HHMM_REGEX, { message: 'breakStartTime must be HH:mm' })
  breakStartTime?: string | null;

  @ApiPropertyOptional({ example: '13:00', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(HHMM_REGEX, { message: 'breakEndTime must be HH:mm' })
  breakEndTime?: string | null;

  @ApiProperty({ default: true })
  @IsBoolean()
  isWorking: boolean;
}

export class UpsertStaffSchedulesDto {
  @ApiProperty({ type: [StaffScheduleItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => StaffScheduleItemDto)
  items: StaffScheduleItemDto[];
}
