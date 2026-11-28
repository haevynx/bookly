import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTimeRangeDto {
  @ApiProperty({ example: '2026-12-25T00:00:00.000Z' })
  @IsDateString()
  startAt: string;

  @ApiProperty({ example: '2026-12-25T17:00:00.000Z' })
  @IsDateString()
  endAt: string;

  @ApiPropertyOptional({ example: 'Nghỉ lễ Giáng Sinh' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
