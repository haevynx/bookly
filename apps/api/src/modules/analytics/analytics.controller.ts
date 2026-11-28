import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type BusinessAnalyticsOverview,
  BusinessMemberRole,
} from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { AnalyticsService } from './analytics.service';
import { AnalyticsOverviewQueryDto } from './dto/analytics-overview-query.dto';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('businesses/:businessId/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary:
      'Get business booking counts, cancellation/no-show rates, revenue, top services, and staff performance (Owner)',
  })
  @ApiOkResponse({ description: 'Analytics overview returned' })
  async getOverview(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Query() query: AnalyticsOverviewQueryDto,
  ): Promise<BusinessAnalyticsOverview> {
    return this.analyticsService.getBusinessOverview(businessId, query);
  }
}
