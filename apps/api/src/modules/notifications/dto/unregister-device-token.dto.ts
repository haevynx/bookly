import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class UnregisterDeviceTokenDto {
  @ApiProperty({ example: 'fcm_token_example_1234567890abcdef' })
  @IsString()
  @MinLength(16)
  @MaxLength(512)
  token!: string;
}
