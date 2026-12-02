import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({
    example: 'Customer123!',
    description: 'Current account password required to confirm permanent deletion',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password: string;
}
