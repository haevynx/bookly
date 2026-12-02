import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { LoyaltyService } from './loyalty.service';

@ApiTags('Loyalty & Stamps')
@ApiBearerAuth()
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  @Get('my')
  @ApiOperation({
    summary: 'List current customer loyalty stamp cards across businesses',
  })
  @ApiOkResponse({ description: 'Loyalty accounts returned' })
  async listMyLoyalty(@CurrentUser() user: AuthenticatedUser) {
    return this.loyaltyService.listMyLoyaltyAccounts(user.id);
  }

  @Post(':businessId/redeem')
  @ApiOperation({
    summary: 'Redeem 5 loyalty stamps for a personal 50,000 VND reward voucher',
  })
  @ApiCreatedResponse({ description: 'Reward voucher minted' })
  async redeemReward(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.loyaltyService.redeemStampsForVoucher(user.id, businessId);
  }
}
