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
import { PlatformRole, type UserProfile } from '@bookly/shared-types';
import type { PaginatedResult } from '../../common/interceptors/response-transform.interceptor';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PlatformRoles } from '../auth/decorators/platform-roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UsersService } from './users.service';

@ApiTags('Admin — Users')
@ApiBearerAuth()
@PlatformRoles(PlatformRole.SYSTEM_ADMIN)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({
    summary: 'List platform users with pagination, search, and filters (Admin)',
  })
  @ApiOkResponse({ description: 'Paginated user list returned' })
  async listUsers(
    @Query() query: AdminListUsersQueryDto,
  ): Promise<PaginatedResult<UserProfile>> {
    return this.usersService.adminListUsers(query);
  }

  @Patch(':userId/status')
  @ApiOperation({ summary: 'Activate or suspend a user account (Admin)' })
  @ApiOkResponse({ description: 'Updated user status returned' })
  async updateUserStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<UserProfile> {
    return this.usersService.adminUpdateUserStatus(admin.id, userId, dto);
  }
}
