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
  Put,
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
import { CreateServiceCategoryDto } from './dto/create-service-category.dto';
import { CreateServiceDto } from './dto/create-service.dto';
import { SyncBranchServicesDto } from './dto/sync-branch-services.dto';
import { UpdateBranchServiceDto } from './dto/update-branch-service.dto';
import { UpdateServiceCategoryDto } from './dto/update-service-category.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ServicesService } from './services.service';

@ApiTags('Services & Branch Services')
@ApiBearerAuth()
@Controller('businesses/:businessId')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  // ---- Service Categories ----

  @Get('service-categories')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List service categories of a business' })
  @ApiOkResponse({ description: 'Service categories returned' })
  async listCategories(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.servicesService.listCategories(businessId);
  }

  @Post('service-categories')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Create a service category (Owner)' })
  @ApiCreatedResponse({ description: 'Service category created' })
  async createCategory(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: CreateServiceCategoryDto,
  ) {
    return this.servicesService.createCategory(businessId, dto);
  }

  @Patch('service-categories/:categoryId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Update a service category (Owner)' })
  @ApiOkResponse({ description: 'Service category updated' })
  async updateCategory(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('categoryId', new ParseUUIDPipe({ version: '4' }))
    categoryId: string,
    @Body() dto: UpdateServiceCategoryDto,
  ) {
    return this.servicesService.updateCategory(businessId, categoryId, dto);
  }

  @Delete('service-categories/:categoryId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a service category (Owner)' })
  @ApiNoContentResponse({ description: 'Service category soft deleted' })
  async deleteCategory(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('categoryId', new ParseUUIDPipe({ version: '4' }))
    categoryId: string,
  ): Promise<void> {
    await this.servicesService.deleteCategory(businessId, categoryId);
  }

  // ---- Business Base Services ----

  @Get('services')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List all base services of a business' })
  @ApiOkResponse({ description: 'Services returned' })
  async listServices(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.servicesService.listServices(businessId);
  }

  @Post('services')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Create a base service for a business (Owner)' })
  @ApiCreatedResponse({ description: 'Service created' })
  async createService(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: CreateServiceDto,
  ) {
    return this.servicesService.createService(businessId, dto);
  }

  @Patch('services/:serviceId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Update a base service (Owner)' })
  @ApiOkResponse({ description: 'Service updated' })
  async updateService(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('serviceId', new ParseUUIDPipe({ version: '4' })) serviceId: string,
    @Body() dto: UpdateServiceDto,
  ) {
    return this.servicesService.updateService(businessId, serviceId, dto);
  }

  @Delete('services/:serviceId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a base service (Owner)' })
  @ApiNoContentResponse({ description: 'Service soft deleted' })
  async deleteService(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('serviceId', new ParseUUIDPipe({ version: '4' })) serviceId: string,
  ): Promise<void> {
    await this.servicesService.deleteService(businessId, serviceId);
  }

  // ---- Branch Services (Per-Branch Menu & Price/Duration Overrides) ----

  @Get('branches/:branchId/services')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary:
      'List branch_services menu configurations with overrides for a branch',
  })
  @ApiOkResponse({ description: 'Branch service configurations returned' })
  async listBranchServices(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.servicesService.listBranchServices(businessId, branchId);
  }

  @Put('branches/:branchId/services')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary:
      'Atomically sync branch_services menu availability and overrides (Owner)',
  })
  @ApiOkResponse({ description: 'Branch services synced' })
  async syncBranchServices(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Body() dto: SyncBranchServicesDto,
  ) {
    return this.servicesService.syncBranchServices(businessId, branchId, dto);
  }

  @Patch('branches/:branchId/services/:serviceId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary:
      'Upsert or toggle a single service availability / override at a branch (Owner)',
  })
  @ApiOkResponse({ description: 'Branch service updated' })
  async upsertBranchService(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Param('serviceId', new ParseUUIDPipe({ version: '4' })) serviceId: string,
    @Body() dto: UpdateBranchServiceDto,
  ) {
    return this.servicesService.upsertSingleBranchService(
      businessId,
      branchId,
      serviceId,
      dto,
    );
  }
}
