import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBranchImageDto {
  @ApiProperty({ example: '/uploads/branches/q1-interior.jpg' })
  @IsString()
  @Matches(/^(\/uploads\/|https?:\/\/)/, {
    message: 'Media URL must be a valid http(s) URL or /uploads/ path',
  })
  @MaxLength(1000)
  url: string;

  @ApiPropertyOptional({ example: 'Không gian ghế cắt Quận 1' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  altText?: string;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isCover?: boolean;
}
