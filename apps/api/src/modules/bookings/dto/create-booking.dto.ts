import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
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
}
