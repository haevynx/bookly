import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BusinessCategory } from '@bookly/shared-types';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateBusinessDto {
  @ApiProperty({ example: 'Classic Saigon Barber' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({
    example: 'classic-saigon-barber',
    description: 'Auto-generated from name if omitted',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  @MaxLength(160)
  slug?: string;

  @ApiProperty({ enum: BusinessCategory, default: BusinessCategory.BARBER_SHOP })
  @IsEnum(BusinessCategory)
  category: BusinessCategory;

  @ApiPropertyOptional({ example: 'Tiệm cắt tóc nam cổ điển chuẩn gentleman.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ example: 'https://cdn.bookly.vn/logo.png' })
  @IsOptional()
  @IsString()
  @Matches(/^(\/uploads\/|https?:\/\/)/, {
    message: 'Logo URL must be a valid http(s) URL or /uploads/ path',
  })
  @MaxLength(1000)
  logoUrl?: string;

  @ApiPropertyOptional({ example: 'https://cdn.bookly.vn/cover.jpg' })
  @IsOptional()
  @IsString()
  @Matches(/^(\/uploads\/|https?:\/\/)/, {
    message: 'Cover URL must be a valid http(s) URL or /uploads/ path',
  })
  @MaxLength(1000)
  coverUrl?: string;

  @ApiPropertyOptional({ example: '02838221122' })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/)
  phone?: string;

  @ApiPropertyOptional({ example: 'contact@classicsaigon.vn' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email?: string;
}
