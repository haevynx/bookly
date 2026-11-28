import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
  ApiTags,
} from '@nestjs/swagger';
import { BusinessMemberRole } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../auth/types/authenticated-user.type';
import { AvailabilityService } from './availability.service';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import { CreateTimeRangeDto } from './dto/create-time-range.dto';
import { UpsertOperatingHoursDto } from './dto/upsert-operating-hours.dto';
import { UpsertStaffSchedulesDto } from './dto/upsert-staff-schedules.dto';
import { SchedulesService } from './schedules.service';

@ApiTags('Schedules & Availability')
@Controller()
export class SchedulesController {
  constructor(
    private readonly schedulesService: SchedulesService,
    private readonly availabilityService: AvailabilityService,
  ) {}

  // ============================================================================
  // Public Endpoints
  // ============================================================================

  @Public()
  @Get('branches/:branchId/operating-hours')
  @ApiOperation({ summary: 'Get weekly operating hours for a branch' })
  @ApiOkResponse({ description: 'Branch operating hours returned' })
  async getPublicOperatingHours(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.schedulesService.getPublicOperatingHours(branchId);
  }

  @Public()
  @Get('branches/:branchId/availability')
  @ApiOperation({
    summary:
      'Compute available booking slots for a branch, date, selected services, and optional staff',
  })
  @ApiOkResponse({ description: 'Available slots computed in branch timezone' })
  async getAvailability(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Query() query: AvailabilityQueryDto,
  ) {
    return this.availabilityService.getBranchAvailability(branchId, query);
  }

  // ============================================================================
  // Management Endpoints (Owner / Staff)
  // ============================================================================

  @Put('businesses/:businessId/branches/:branchId/operating-hours')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Upsert weekly operating hours for a branch (Owner)' })
  @ApiOkResponse({ description: 'Branch operating hours updated' })
  async upsertOperatingHours(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Body() dto: UpsertOperatingHoursDto,
  ) {
    return this.schedulesService.upsertOperatingHours(
      businessId,
      branchId,
      dto,
    );
  }

  @Get('businesses/:businessId/branches/:branchId/closures')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List special holiday/closure intervals for a branch' })
  @ApiOkResponse({ description: 'Branch closures returned' })
  async listBranchClosures(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.schedulesService.listBranchClosures(businessId, branchId);
  }

  @Post('businesses/:businessId/branches/:branchId/closures')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Add a special holiday/closure interval (Owner)' })
  @ApiCreatedResponse({ description: 'Branch closure created' })
  async createBranchClosure(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Body() dto: CreateTimeRangeDto,
  ) {
    return this.schedulesService.createBranchClosure(businessId, branchId, dto);
  }

  @Delete('businesses/:businessId/branches/:branchId/closures/:closureId')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a branch closure interval (Owner)' })
  @ApiNoContentResponse({ description: 'Branch closure deleted' })
  async deleteBranchClosure(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Param('closureId', new ParseUUIDPipe({ version: '4' })) closureId: string,
  ): Promise<void> {
    await this.schedulesService.deleteBranchClosure(
      businessId,
      branchId,
      closureId,
    );
  }

  @Get('businesses/:businessId/staff/:staffId/schedules')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'Get weekly shift schedules for a staff member' })
  @ApiOkResponse({ description: 'Staff schedules returned' })
  async listStaffSchedules(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
  ) {
    return this.schedulesService.listStaffSchedules(businessId, staffId);
  }

  @Put('businesses/:businessId/staff/:staffId/schedules')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary: 'Upsert weekly shift & break schedules for a staff member (Owner)',
  })
  @ApiOkResponse({ description: 'Staff schedules updated' })
  async upsertStaffSchedules(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Body() dto: UpsertStaffSchedulesDto,
  ) {
    return this.schedulesService.upsertStaffSchedules(businessId, staffId, dto);
  }

  @Get('businesses/:businessId/staff/:staffId/time-offs')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List time-off intervals for a staff member' })
  @ApiOkResponse({ description: 'Staff time offs returned' })
  async listStaffTimeOffs(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
  ) {
    return this.schedulesService.listStaffTimeOffs(businessId, staffId);
  }

  @Post('businesses/:businessId/staff/:staffId/time-offs')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'Create a staff time-off interval (Owner or self Staff)',
  })
  @ApiCreatedResponse({ description: 'Staff time off created' })
  async createStaffTimeOff(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Body() dto: CreateTimeRangeDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.schedulesService.createStaffTimeOff(
      businessId,
      staffId,
      dto,
      user,
      req.businessMembership,
    );
  }

  @Delete('businesses/:businessId/staff/:staffId/time-offs/:timeOffId')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a staff time-off interval (Owner or self Staff)',
  })
  @ApiNoContentResponse({ description: 'Staff time off deleted' })
  async deleteStaffTimeOff(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('staffId', new ParseUUIDPipe({ version: '4' })) staffId: string,
    @Param('timeOffId', new ParseUUIDPipe({ version: '4' })) timeOffId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.schedulesService.deleteStaffTimeOff(
      businessId,
      staffId,
      timeOffId,
      user,
      req.businessMembership,
    );
  }
}
