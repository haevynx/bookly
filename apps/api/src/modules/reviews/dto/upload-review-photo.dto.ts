import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class UploadReviewPhotoDto {
  @ApiProperty({
    description: 'Base64 data URL (JPEG, PNG, or WebP, max 2 MB)',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD...',
  })
  @IsString()
  @MaxLength(3_000_000)
  dataUrl: string;
}
