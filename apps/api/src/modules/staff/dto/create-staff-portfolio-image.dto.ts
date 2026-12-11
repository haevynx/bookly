import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateStaffPortfolioImageDto {
  @ApiProperty({
    example: '/uploads/portfolio/fade-reel.mp4',
  })
  @IsString()
  @Matches(/^(\/uploads\/|https?:\/\/)/, {
    message: 'Portfolio media URL must be a valid http(s) URL or /uploads/ path',
  })
  @MaxLength(2048)
  url: string;

  @ApiPropertyOptional({ example: 'Mid Skin Fade & Textured Crop' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  sortOrder?: number;
}
