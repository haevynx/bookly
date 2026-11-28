import { ApiProperty } from '@nestjs/swagger';
import { PaymentStatus } from '@bookly/shared-types';
import { IsEnum } from 'class-validator';

export class UpdatePaymentStatusDto {
  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PAID })
  @IsEnum(PaymentStatus)
  paymentStatus: PaymentStatus;
}
