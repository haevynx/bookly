import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PlatformRole } from '@bookly/shared-types';
import { PlatformRoles } from '../auth/decorators/platform-roles.decorator';
import { BusinessesService } from './businesses.service';
import { UpdateBusinessStatusDto } from './dto/update-business-status.dto';

@ApiTags('Admin — Businesses')
@ApiBearerAuth()
@PlatformRoles(PlatformRole.SYSTEM_ADMIN)
@Controller('admin/businesses')
export class AdminBusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Get()
  @ApiOperation({ summary: 'List all businesses on the platform (System Admin)' })
  @ApiOkResponse({ description: 'All platform businesses returned' })
  async listAllBusinesses(
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.businessesService.adminListBusinesses({ search, status });
  }

  @Patch(':businessId/status')
  @ApiOperation({
    summary: 'Update business platform status (ACTIVE / SUSPENDED / DRAFT)',
  })
  @ApiOkResponse({ description: 'Business status updated' })
  async updateStatus(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: UpdateBusinessStatusDto,
  ) {
    return this.businessesService.adminUpdateBusinessStatus(businessId, dto);
  }
}
