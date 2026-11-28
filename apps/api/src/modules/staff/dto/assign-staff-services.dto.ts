import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class StaffServiceAssignmentDto {
  @ApiProperty()
  @IsUUID('4')
  serviceId: string;

  @ApiPropertyOptional({ example: 40, minimum: 5, maximum: 480, nullable: true })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(480)
  durationOverrideMinutes?: number | null;

  @ApiPropertyOptional({ example: 180000, minimum: 0, nullable: true })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceOverrideAmount?: number | null;
}

export class AssignStaffServicesDto {
  @ApiProperty({ type: [StaffServiceAssignmentDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => StaffServiceAssignmentDto)
  items: StaffServiceAssignmentDto[];
}
