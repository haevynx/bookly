import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { UserProfile } from '@bookly/shared-types';
import type { PaginatedResult } from '../../common/interceptors/response-transform.interceptor';
import { PrismaService } from '../../database/prisma.service';
import { AuthService } from '../auth/auth.service';
import { serializeUserProfile } from '../auth/utils/user-serializer';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';

const USER_PROFILE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  platformRole: true,
  isActive: true,
  emailVerifiedAt: true,
  createdAt: true,
  businessMemberships: {
    where: {
      isActive: true,
      business: {
        deletedAt: null,
      },
    },
    select: {
      id: true,
      businessId: true,
      role: true,
      branchId: true,
      business: {
        select: {
          name: true,
        },
      },
    },
  },
} as const;

const ADMIN_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  platformRole: true,
  isActive: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

const ALLOWED_ADMIN_SORT_FIELDS = new Set(['createdAt', 'fullName', 'email']);

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async getMyProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
      },
      select: USER_PROFILE_SELECT,
    });

    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    return serializeUserProfile(user, true);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    if (dto.phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: {
          phone: dto.phone,
          deletedAt: null,
          NOT: { id: userId },
        },
        select: { id: true },
      });

      if (existingPhone) {
        throw new ConflictException({
          code: 'PHONE_ALREADY_EXISTS',
          message: 'This phone number is already used by another account',
        });
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
      },
      select: USER_PROFILE_SELECT,
    });

    return serializeUserProfile(updated, true);
  }

  async changeMyPassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
      },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const isCurrentValid = await this.authService.verifyPassword(
      user.passwordHash,
      dto.currentPassword,
    );

    if (!isCurrentValid) {
      throw new BadRequestException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect',
      });
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException({
        code: 'SAME_PASSWORD',
        message: 'New password must be different from current password',
      });
    }

    const newPasswordHash = await this.authService.hashPassword(dto.newPassword);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return {
      message:
        'Password updated successfully. All active sessions have been revoked.',
    };
  }

  async adminListUsers(
    query: AdminListUsersQueryDto,
  ): Promise<PaginatedResult<UserProfile>> {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(query.role ? { platformRole: query.role } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const sortBy =
      query.sortBy && ALLOWED_ADMIN_SORT_FIELDS.has(query.sortBy)
        ? query.sortBy
        : 'createdAt';

    const skip = (query.page - 1) * query.limit;

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: ADMIN_USER_SELECT,
        orderBy: { [sortBy]: query.sortOrder },
        skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: users.map((u) => serializeUserProfile(u, false)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async adminUpdateUserStatus(
    adminUserId: string,
    targetUserId: string,
    dto: UpdateUserStatusDto,
  ): Promise<UserProfile> {
    if (adminUserId === targetUserId && !dto.isActive) {
      throw new BadRequestException({
        code: 'CANNOT_DEACTIVATE_SELF',
        message: 'You cannot deactivate your own admin account',
      });
    }

    const existing = await this.prisma.user.findFirst({
      where: {
        id: targetUserId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { isActive: dto.isActive },
        select: ADMIN_USER_SELECT,
      });

      if (!dto.isActive) {
        await tx.refreshToken.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return user;
    });

    return serializeUserProfile(updated, false);
  }
}
