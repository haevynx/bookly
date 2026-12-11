import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class AdjustLoyaltyDto {
  @ApiProperty({
    example: 1,
    description: 'Number of stamps to add (positive) or deduct (negative)',
  })
  @IsInt()
  @Min(-10)
  @Max(10)
  stampsDelta: number;

  @ApiProperty({
    example: 'Tặng 1 tem tri ân khách hàng thân thiết',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  reason: string;
}
