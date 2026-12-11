import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BusinessMemberRole } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateServicePackageDto } from './dto/create-service-package.dto';
import { ListMyPackagesQueryDto } from './dto/list-my-packages-query.dto';
import { UpdatePackageStatusDto } from './dto/update-package-status.dto';
import { PackagesService } from './packages.service';

@ApiTags('Service Packages')
@Controller()
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  @Public()
  @Get('branches/:branchId/packages')
  @ApiOperation({
    summary: 'List active multi-session service packages available at a branch',
  })
  @ApiOkResponse({ description: 'Service packages returned' })
  async listBranchPackages(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.packagesService.listBranchPackages(branchId);
  }

  @Get('packages/me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List current customer service package wallet' })
  @ApiOkResponse({ description: 'Customer packages returned' })
  async listMyPackages(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListMyPackagesQueryDto,
  ) {
    return this.packagesService.listMyPackages(user.id, query);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('packages/:packageId/claim')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Register a multi-session service package (pay at store on first visit)',
  })
  @ApiCreatedResponse({ description: 'Customer service package activated' })
  async claimPackage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('packageId', new ParseUUIDPipe({ version: '4' })) packageId: string,
  ) {
    return this.packagesService.claimPackage(user.id, packageId);
  }

  @Get('businesses/:businessId/packages')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List all service packages for a business' })
  @ApiOkResponse({ description: 'Business service packages returned' })
  async listBusinessPackages(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.packagesService.listBusinessPackages(businessId);
  }

  @Post('businesses/:businessId/packages')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Create a new multi-session service package' })
  @ApiCreatedResponse({ description: 'Service package created' })
  async createServicePackage(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: CreateServicePackageDto,
  ) {
    return this.packagesService.createServicePackage(businessId, dto);
  }

  @Patch('businesses/:businessId/packages/:packageId/status')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Activate or deactivate a service package' })
  @ApiOkResponse({ description: 'Service package status updated' })
  async updatePackageStatus(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('packageId', new ParseUUIDPipe({ version: '4' })) packageId: string,
    @Body() dto: UpdatePackageStatusDto,
  ) {
    return this.packagesService.updatePackageStatus(
      businessId,
      packageId,
      dto.isActive,
    );
  }
}
