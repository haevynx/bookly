import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateWaitlistDto } from './dto/create-waitlist.dto';
import { WaitlistService } from './waitlist.service';

@ApiTags('Waitlist')
@ApiBearerAuth()
@Controller('waitlist')
export class WaitlistController {
  constructor(private readonly waitlistService: WaitlistService) {}

  @Post()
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

  @Get('my')
  @ApiOperation({ summary: 'List current customer active/notified waitlist entries' })
  @ApiOkResponse({ description: 'Customer waitlist returned' })
  async listMyWaitlist(@CurrentUser() user: AuthenticatedUser) {
    return this.waitlistService.listMyWaitlist(user.id);
  }

  @Delete(':entryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave a waitlist entry' })
  @ApiNoContentResponse({ description: 'Waitlist entry cancelled' })
  async cancelWaitlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entryId', new ParseUUIDPipe({ version: '4' })) entryId: string,
  ): Promise<void> {
    await this.waitlistService.cancelWaitlist(user.id, entryId);
  }
}
