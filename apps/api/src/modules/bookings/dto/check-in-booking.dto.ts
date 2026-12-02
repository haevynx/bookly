import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CheckInBookingDto {
  @ApiProperty({
    example: 'BK-261130-A1B2',
    description: 'Booking code scanned from customer QR pass or entered at reception',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(4)
  @MaxLength(32)
  bookingCode: string;
}
