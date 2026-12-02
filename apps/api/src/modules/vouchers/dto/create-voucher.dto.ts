import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VoucherDiscountType } from '@bookly/shared-types';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateVoucherDto {
  @ApiProperty({ example: 'SUMMER25' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(40)
  @Matches(/^[A-Z0-9_-]+$/, {
    message: 'Voucher code may only contain A-Z, 0-9, underscore, or hyphen',
  })
  code: string;

  @ApiProperty({ example: 'Giảm 25% mùa hè' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Restrict voucher to a single branch UUID' })
  @IsOptional()
  @IsUUID('4')
  branchId?: string;

  @ApiProperty({ enum: VoucherDiscountType })
  @IsEnum(VoucherDiscountType)
  discountType: VoucherDiscountType;

  @ApiProperty({ example: 20 })
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  discountValue: number;

  @ApiPropertyOptional({ example: 50000 })
  @IsOptional()
  @IsInt()
  @Min(1000)
  maxDiscountAmount?: number;

  @ApiPropertyOptional({ example: 100000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderAmount?: number;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @ApiProperty({ example: '2026-11-30T00:00:00.000Z' })
  @IsDateString()
  startsAt: string;

  @ApiProperty({ example: '2027-02-28T23:59:59.000Z' })
  @IsDateString()
  expiresAt: string;
}
