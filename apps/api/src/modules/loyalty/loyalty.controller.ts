import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { BusinessMemberRole } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { AdjustLoyaltyDto } from './dto/adjust-loyalty.dto';
import { LoyaltyService } from './loyalty.service';

@ApiTags('Loyalty & Stamps')
@ApiBearerAuth()
@Controller()
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  @Get('loyalty/my')
  @ApiOperation({
    summary: 'List current customer loyalty stamp cards across businesses',
  })
  @ApiOkResponse({ description: 'Loyalty accounts returned' })
  async listMyLoyalty(@CurrentUser() user: AuthenticatedUser) {
    return this.loyaltyService.listMyLoyaltyAccounts(user.id);
  }

  @Post('loyalty/:businessId/redeem')
  @ApiOperation({
    summary:
      'Redeem 5 loyalty stamps for a personal 50,000 VND reward voucher',
  })
  @ApiCreatedResponse({ description: 'Reward voucher minted' })
  async redeemReward(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.loyaltyService.redeemStampsForVoucher(user.id, businessId);
  }

  @Post('businesses/:businessId/customers/:customerId/loyalty-adjust')
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({
    summary: 'Manually award or deduct loyalty stamps for a customer (Owner)',
  })
  @ApiCreatedResponse({ description: 'Loyalty stamps adjusted' })
  async adjustCustomerStamps(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('customerId', new ParseUUIDPipe({ version: '4' }))
    customerId: string,
    @Body() dto: AdjustLoyaltyDto,
  ) {
    return this.loyaltyService.adjustCustomerStamps(
      businessId,
      customerId,
      dto.stampsDelta,
      dto.reason,
    );
  }
}
