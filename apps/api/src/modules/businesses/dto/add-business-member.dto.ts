import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BusinessMemberRole } from '@bookly/shared-types';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsUUID } from 'class-validator';

export class AddBusinessMemberDto {
  @ApiProperty({ example: 'staff1@bookly.vn' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @ApiProperty({ enum: BusinessMemberRole, example: BusinessMemberRole.STAFF })
  @IsEnum(BusinessMemberRole)
  role: BusinessMemberRole;

  @ApiPropertyOptional({
    description: 'Optional branch scope (recommended for STAFF)',
  })
  @IsOptional()
  @IsUUID('4')
  branchId?: string;
}
