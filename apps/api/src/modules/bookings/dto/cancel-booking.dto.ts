import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelBookingDto {
  @ApiPropertyOptional({ example: 'Thay đổi kế hoạch cá nhân' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
