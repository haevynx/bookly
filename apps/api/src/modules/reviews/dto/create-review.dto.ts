import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReviewDto {
  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  branchRating: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  staffRating: number;

  @ApiPropertyOptional({
    example: 'Cắt Skin Fade cực kỳ sắc nét, tiệm sạch và đúng giờ!',
    maxLength: 1000,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 3,
    description: 'Up to 3 uploaded review photo URLs',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  @Matches(/^(\/uploads\/reviews\/|https?:\/\/)/, {
    each: true,
    message: 'Each photo URL must be a valid uploaded or HTTPS image URL',
  })
  photoUrls?: string[];
}
