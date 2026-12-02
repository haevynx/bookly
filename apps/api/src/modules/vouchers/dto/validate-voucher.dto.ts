import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';

export class ValidateVoucherDto {
  @ApiProperty()
  @IsUUID('4')
  branchId: string;

  @ApiProperty({ example: 'WELCOME20' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  code: string;

  @ApiProperty({ example: 180000 })
  @IsInt()
  @Min(0)
  subtotalAmount: number;
}
