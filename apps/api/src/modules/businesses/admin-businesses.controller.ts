import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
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
