import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateInternalNoteDto {
  @ApiPropertyOptional({
    example: 'Thanh toán chuyển khoản VietQR · Tip thợ 30.000đ',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  internalNote?: string | null;
}
