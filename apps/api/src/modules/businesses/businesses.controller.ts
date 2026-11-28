import {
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
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { BusinessesService } from './businesses.service';
import { AddBusinessMemberDto } from './dto/add-business-member.dto';
import { CreateBranchImageDto } from './dto/create-branch-image.dto';
import { CreateBranchDto } from './dto/create-branch.dto';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';

@ApiTags('Businesses & Branches (Management)')
@ApiBearerAuth()
@Controller()
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Post('businesses')
  @ApiOperation({
    summary: 'Create a new business (current user automatically becomes OWNER)',
  })
  @ApiCreatedResponse({ description: 'Business created' })
  async createBusiness(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBusinessDto,
  ) {
    return this.businessesService.createBusiness(user.id, dto);
  }

  @Get('my/businesses')
  @ApiOperation({
    summary: 'List businesses where the current user is OWNER or STAFF',
  })
  @ApiOkResponse({ description: 'User businesses returned' })
  async listMyBusinesses(@CurrentUser() user: AuthenticatedUser) {
    return this.businessesService.listMyBusinesses(user.id);
  }

  @Patch('businesses/:businessId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Update business profile (Owner)' })
  @ApiOkResponse({ description: 'Business updated' })
  async updateBusiness(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businessesService.updateBusiness(businessId, dto);
  }

  @Post('businesses/:businessId/branches')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Create a new branch for a business (Owner)' })
  @ApiCreatedResponse({ description: 'Branch created' })
  async createBranch(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: CreateBranchDto,
  ) {
    return this.businessesService.createBranch(businessId, dto);
  }

  @Patch('businesses/:businessId/branches/:branchId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary: 'Update branch profile and booking/cancellation policies (Owner)',
  })
  @ApiOkResponse({ description: 'Branch updated' })
  async updateBranch(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Body() dto: UpdateBranchDto,
  ) {
    return this.businessesService.updateBranch(businessId, branchId, dto);
  }

  @Delete('businesses/:businessId/branches/:branchId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a branch (Owner)' })
  @ApiNoContentResponse({ description: 'Branch soft deleted' })
  async deleteBranch(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ): Promise<void> {
    await this.businessesService.deleteBranch(businessId, branchId);
  }

  @Post('businesses/:businessId/branches/:branchId/images')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Add an image URL to a branch (Owner)' })
  @ApiCreatedResponse({ description: 'Branch image added' })
  async addBranchImage(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Body() dto: CreateBranchImageDto,
  ) {
    return this.businessesService.addBranchImage(businessId, branchId, dto);
  }

  @Delete('businesses/:businessId/branches/:branchId/images/:imageId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove an image from a branch (Owner)' })
  @ApiNoContentResponse({ description: 'Branch image deleted' })
  async deleteBranchImage(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Param('imageId', new ParseUUIDPipe({ version: '4' })) imageId: string,
  ): Promise<void> {
    await this.businessesService.deleteBranchImage(
      businessId,
      branchId,
      imageId,
    );
  }

  @Get('businesses/:businessId/members')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'List active SaaS members of a business (Owner)' })
  @ApiOkResponse({ description: 'Business members returned' })
  async listMembers(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.businessesService.listMembers(businessId);
  }

  @Post('businesses/:businessId/members')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary: 'Add an OWNER or STAFF member to a business by email (Owner)',
  })
  @ApiCreatedResponse({ description: 'Business member added' })
  async addMember(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: AddBusinessMemberDto,
  ) {
    return this.businessesService.addMember(businessId, dto);
  }

  @Delete('businesses/:businessId/members/:memberId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a business member access (Owner)' })
  @ApiNoContentResponse({ description: 'Business member removed' })
  async removeMember(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('memberId', new ParseUUIDPipe({ version: '4' })) memberId: string,
  ): Promise<void> {
    await this.businessesService.removeMember(businessId, memberId);
  }
}
