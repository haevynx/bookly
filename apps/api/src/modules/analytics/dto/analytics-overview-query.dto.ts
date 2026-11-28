import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';

export class AnalyticsOverviewQueryDto {
  @ApiPropertyOptional({ description: 'Optional branch UUID filter' })
  @IsOptional()
  @IsUUID('4')
  branchId?: string;

  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'Start date YYYY-MM-DD (defaults to 30 days ago)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'from must be in YYYY-MM-DD format',
  })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'End date YYYY-MM-DD (defaults to 30 days ahead)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'to must be in YYYY-MM-DD format',
  })
  to?: string;
}
