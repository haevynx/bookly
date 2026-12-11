import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class SendChatMessageDto {
  @ApiPropertyOptional({
    example: 'Cho mình hỏi mẫu fade này cắt hết bao lâu ạ?',
    maxLength: 1000,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(1000)
  content?: string;

  @ApiPropertyOptional({
    description: 'Optional base64 JPEG/PNG/WebP data URL (max 2 MB)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(3_000_000)
  imageDataUrl?: string;

  @ApiPropertyOptional({
    description: 'Optional uploaded image or video URL from /api/v1/media/upload',
    example: '/uploads/chat/abc12345.mp4',
  })
  @IsOptional()
  @IsString()
  @Matches(/^(\/uploads\/|https?:\/\/)/, {
    message: 'Media URL must be a valid http(s) URL or /uploads/ path',
  })
  @MaxLength(1000)
  mediaUrl?: string;
}
