import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class RescheduleBookingDto {
  @ApiProperty({ example: '2026-12-05T03:00:00.000Z' })
  @IsDateString()
  startAt: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Optional new staff UUID; keeps existing staff if omitted',
  })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsUUID('4')
  staffId?: string | null;

  @ApiPropertyOptional({ example: 'Bận họp đột xuất nên đổi sang 10:00' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
