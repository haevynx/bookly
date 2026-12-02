import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { BusinessMemberRole } from '@bookly/shared-types';
import { isUUID } from 'class-validator';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import type { AuthenticatedRequest } from '../auth/types/authenticated-user.type';
import { AssignStaffServicesDto } from './dto/assign-staff-services.dto';
import { CreateStaffPortfolioImageDto } from './dto/create-staff-portfolio-image.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffService } from './staff.service';

@ApiTags('Staff & Staff Services')
@ApiBearerAuth()
@Controller('businesses/:businessId/staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List staff profiles in a business' })
  @ApiQuery({ name: 'branchId', required: false })
  @ApiOkResponse({ description: 'Staff list returned' })
  async listStaff(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Req() req: AuthenticatedRequest,
    @Query('branchId') branchId?: string,
  ) {
    if (branchId && !isUUID(branchId)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'branchId query parameter must be a valid UUID',
      });
    }

    return this.staffService.listStaff(
      businessId,
      branchId,
      req.businessMembership,
    );
  }

  @Post()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Create a staff profile for a branch (Owner)' })
  @ApiCreatedResponse({ description: 'Staff profile created' })
  async createStaff(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: CreateStaffDto,
  ) {
    return this.staffService.createStaff(businessId, dto);
  }

  @Patch(':staffId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Update a staff profile (Owner)' })
  @ApiOkResponse({ description: 'Staff profile updated' })
  async updateStaff(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Body() dto: UpdateStaffDto,
  ) {
    return this.staffService.updateStaff(businessId, staffId, dto);
  }

  @Delete(':staffId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a staff profile (Owner)' })
  @ApiNoContentResponse({ description: 'Staff profile soft deleted' })
  async deleteStaff(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
  ): Promise<void> {
    await this.staffService.deleteStaff(businessId, staffId);
  }

  @Put(':staffId/services')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary:
      'Atomically replace the services assigned to a staff member (Owner)',
  })
  @ApiOkResponse({ description: 'Staff services updated' })
  async assignStaffServices(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Body() dto: AssignStaffServicesDto,
  ) {
    return this.staffService.assignStaffServices(businessId, staffId, dto);
  }

  @Post(':staffId/portfolio')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'Add a haircut portfolio photo for a stylist' })
  @ApiCreatedResponse({ description: 'Portfolio photo added' })
  async addPortfolioImage(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Body() dto: CreateStaffPortfolioImageDto,
  ) {
    return this.staffService.addPortfolioImage(businessId, staffId, dto);
  }

  @Delete(':staffId/portfolio/:imageId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a haircut portfolio photo from a stylist' })
  @ApiNoContentResponse({ description: 'Portfolio photo deleted' })
  async deletePortfolioImage(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Param('imageId', new ParseUUIDPipe({ version: '4' })) imageId: string,
  ): Promise<void> {
    await this.staffService.deletePortfolioImage(businessId, staffId, imageId);
  }
}
