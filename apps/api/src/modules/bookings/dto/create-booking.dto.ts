import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateBookingDto {
  @ApiProperty()
  @IsUUID('4')
  branchId: string;

  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 5,
    description: '1 to 5 unique service UUIDs',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsUUID('4', { each: true })
  serviceIds: string[];

  @ApiPropertyOptional({
    nullable: true,
    description: 'Specific staff UUID, or omit/null for "Any available staff"',
  })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsUUID('4')
  staffId?: string | null;

  @ApiProperty({ example: '2026-12-05T02:00:00.000Z' })
  @IsDateString()
  startAt: string;

  @ApiPropertyOptional({ example: 'Cắt ngắn hai bên, giữ đỉnh đầu dài' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customerNote?: string;

  @ApiPropertyOptional({
    example: 'WELCOME20',
    description: 'Optional promotional voucher code',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  voucherCode?: string;

  @ApiPropertyOptional({
    description: 'Optional customer service package UUID to redeem 1 session',
  })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsUUID('4')
  customerPackageId?: string | null;

  @ApiPropertyOptional({
    example: 'Nguyễn Minh Quân',
    description: 'Optional guest name when booking for someone else',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(120)
  bookedForName?: string;

  @ApiPropertyOptional({
    example: '0909123456',
    description: 'Optional guest phone when booking for someone else',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: 'Guest phone number must be 9 to 15 digits',
  })
  bookedForPhone?: string;
}
