import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateServicePackageDto {
  @ApiProperty({ example: 'Thẻ 5 lượt Cắt Fade & Gội VIP' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({
    example: 'Tiết kiệm 20% áp dụng tại tất cả chi nhánh trong 6 tháng.',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Optional branch UUID (null = all branches)' })
  @IsOptional()
  @IsUUID('4')
  branchId?: string;

  @ApiProperty({ example: 5, minimum: 2, maximum: 50 })
  @IsInt()
  @Min(2)
  @Max(50)
  totalSessions: number;

  @ApiProperty({ example: 590000, minimum: 10000 })
  @IsInt()
  @Min(10000)
  @Max(100_000_000)
  priceAmount: number;

  @ApiProperty({ example: 750000, minimum: 10000 })
  @IsInt()
  @Min(10000)
  @Max(100_000_000)
  originalPriceAmount: number;

  @ApiPropertyOptional({ example: 180, minimum: 7, maximum: 730 })
  @IsOptional()
  @IsInt()
  @Min(7)
  @Max(730)
  validityDays?: number;
}
