import { Body, Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { UserProfile } from '@bookly/shared-types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UploadAvatarDto } from './dto/upload-avatar.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Get current user profile and active business memberships',
  })
  @ApiOkResponse({ description: 'Current user profile returned' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.usersService.getMyProfile(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiOkResponse({ description: 'Updated user profile returned' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    return this.usersService.updateMyProfile(user.id, dto);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('me/avatar')
  @ApiOperation({
    summary: 'Upload a base64 JPEG/PNG/WebP avatar for the current user',
  })
  @ApiOkResponse({ description: 'Updated user profile with new avatarUrl' })
  async uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadAvatarDto,
  ): Promise<UserProfile> {
    return this.usersService.uploadMyAvatar(user.id, dto);
  }

  @Delete('me/avatar')
  @ApiOperation({ summary: 'Remove current user avatar' })
  @ApiOkResponse({ description: 'Updated user profile with avatar cleared' })
  async removeAvatar(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<UserProfile> {
    return this.usersService.removeMyAvatar(user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Patch('me/password')
  @ApiOperation({
    summary: 'Change current user password and revoke all existing sessions',
  })
  @ApiOkResponse({ description: 'Password updated successfully' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    return this.usersService.changeMyPassword(user.id, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Delete('me')
  @ApiOperation({
    summary:
      'Permanently delete (soft-delete & anonymize) current user account and revoke all sessions',
  })
  @ApiOkResponse({ description: 'Account deleted successfully' })
  async deleteMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
  ): Promise<{ message: string }> {
    return this.usersService.deleteMyAccount(user.id, dto);
  }
}
