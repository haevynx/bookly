import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class OpenConversationDto {
  @ApiProperty({ description: 'Target branch UUID' })
  @IsUUID('4')
  branchId: string;

  @ApiPropertyOptional({ description: 'Optional related booking UUID' })
  @IsOptional()
  @IsUUID('4')
  bookingId?: string;
}
