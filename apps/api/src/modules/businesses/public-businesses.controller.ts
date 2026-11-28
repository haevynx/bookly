import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { BusinessesService } from './businesses.service';
import { ListBusinessesQueryDto } from './dto/list-businesses-query.dto';

@ApiTags('Public Discovery')
@Public()
@Controller()
export class PublicBusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Get('businesses')
  @ApiOperation({
    summary: 'List and search active Barber Shops & Hair Salons',
  })
  @ApiOkResponse({ description: 'Paginated active businesses returned' })
  async listBusinesses(@Query() query: ListBusinessesQueryDto) {
    return this.businessesService.listPublicBusinesses(query);
  }

  @Get('businesses/:businessIdOrSlug')
  @ApiOperation({ summary: 'Get active business detail by UUID or slug' })
  @ApiOkResponse({ description: 'Business detail returned' })
  async getBusiness(@Param('businessIdOrSlug') businessIdOrSlug: string) {
    return this.businessesService.getPublicBusinessDetail(businessIdOrSlug);
  }

  @Get('branches/:branchId')
  @ApiOperation({
    summary:
      'Get branch detail including operating hours, enabled services, and bookable staff',
  })
  @ApiOkResponse({ description: 'Branch detail returned' })
  async getBranch(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.businessesService.getPublicBranchDetail(branchId);
  }

  @Get('branches/:branchId/services')
  @ApiOperation({
    summary:
      'List services enabled at this branch with branch-level price/duration overrides applied',
  })
  @ApiOkResponse({ description: 'Branch services returned' })
  async listBranchServices(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.businessesService.listPublicBranchServices(branchId);
  }

  @Get('branches/:branchId/staff')
  @ApiOperation({
    summary:
      'List bookable staff at this branch; filter by comma-separated serviceIds to find staff qualified for all selected services',
  })
  @ApiQuery({
    name: 'serviceIds',
    required: false,
    description: 'Comma-separated service UUIDs',
  })
  @ApiOkResponse({ description: 'Bookable branch staff returned' })
  async listBranchStaff(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Query('serviceIds') serviceIds?: string,
  ) {
    return this.businessesService.listPublicBranchStaff(branchId, serviceIds);
  }
}
