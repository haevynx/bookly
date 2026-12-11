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
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { BusinessMemberRole, WaitlistStatus } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateWaitlistDto } from './dto/create-waitlist.dto';
import { UpdateWaitlistStatusDto } from './dto/update-waitlist-status.dto';
import { WaitlistService } from './waitlist.service';

@ApiTags('Waitlist')
@ApiBearerAuth()
@Controller()
export class WaitlistController {
  constructor(private readonly waitlistService: WaitlistService) {}

  @Post('waitlist')
  @ApiOperation({
    summary: 'Join waitlist to be notified automatically when a slot opens up',
  })
  @ApiCreatedResponse({ description: 'Joined waitlist' })
  async joinWaitlist(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWaitlistDto,
  ) {
    return this.waitlistService.joinWaitlist(user.id, dto);
  }

  @Get('waitlist/my')
  @ApiOperation({
    summary: 'List current customer active/notified waitlist entries',
  })
  @ApiOkResponse({ description: 'Customer waitlist returned' })
  async listMyWaitlist(@CurrentUser() user: AuthenticatedUser) {
    return this.waitlistService.listMyWaitlist(user.id);
  }

  @Delete('waitlist/:entryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave a waitlist entry' })
  @ApiNoContentResponse({ description: 'Waitlist entry cancelled' })
  async cancelWaitlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entryId', new ParseUUIDPipe({ version: '4' })) entryId: string,
  ): Promise<void> {
    await this.waitlistService.cancelWaitlist(user.id, entryId);
  }

  @Get('businesses/:businessId/waitlist')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'List waitlist entries for a business (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Business waitlist returned' })
  async listBusinessWaitlist(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Query('branchId') branchId?: string,
    @Query('status') status?: WaitlistStatus,
  ) {
    return this.waitlistService.listBusinessWaitlist(businessId, {
      branchId,
      status,
    });
  }

  @Patch('businesses/:businessId/waitlist/:entryId/status')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'Update status of a business waitlist entry (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Waitlist status updated' })
  async updateBusinessWaitlistStatus(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('entryId', new ParseUUIDPipe({ version: '4' })) entryId: string,
    @Body() dto: UpdateWaitlistStatusDto,
  ) {
    return this.waitlistService.updateBusinessWaitlistStatus(
      businessId,
      entryId,
      dto.status,
    );
  }
}
