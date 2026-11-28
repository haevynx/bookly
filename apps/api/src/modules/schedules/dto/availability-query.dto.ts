import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';

export class AvailabilityQueryDto {
  @ApiProperty({
    example: '2026-12-05',
    description: 'Branch local calendar date in YYYY-MM-DD format',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date: string;

  @ApiProperty({
    example: 'uuid-1,uuid-2',
    description: 'Comma-separated service UUIDs (1 to 5 services)',
  })
  @IsString()
  serviceIds: string;

  @ApiPropertyOptional({
    description: 'Optional staff UUID; omit for "Any available staff"',
  })
  @IsOptional()
  @IsUUID('4')
  staffId?: string;
}
