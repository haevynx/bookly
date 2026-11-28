import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '@bookly/shared-types';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CompleteBookingDto {
  @ApiPropertyOptional({
    enum: PaymentStatus,
    example: PaymentStatus.PAID,
  })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @ApiPropertyOptional({ example: 'Khách hài lòng, thanh toán tiền mặt tại quầy' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  internalNote?: string;
}
