import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Nguyễn Văn B' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ example: '0909876543', nullable: true })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: 'Phone number must be 9 to 15 digits (optional leading +)',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    example: 'https://cdn.bookly.vn/avatars/user-1.jpg',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1000)
  avatarUrl?: string | null;

  @ApiPropertyOptional({
    example: 'Tóc dày, hơi xoăn nhẹ',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(60)
  hairType?: string | null;

  @ApiPropertyOptional({
    example: 'Thích cắt Mid Skin Fade 0.5mm hai bên, giữ mái dài 6cm',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(500)
  styleNote?: string | null;

  @ApiPropertyOptional({
    example: 'Da đầu nhạy cảm với thuốc tẩy mạnh',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(255)
  allergyNote?: string | null;
}
