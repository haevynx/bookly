import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class UploadAvatarDto {
  @ApiProperty({
    description:
      'Base64 data URL of JPEG, PNG, or WebP avatar image (max 2MB decoded)',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsString()
  @MaxLength(3_000_000, { message: 'Avatar image payload is too large (max 2MB)' })
  @Matches(/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/, {
    message: 'Avatar must be a valid base64 JPEG, PNG, or WebP image data URL',
  })
  dataUrl!: string;
}
