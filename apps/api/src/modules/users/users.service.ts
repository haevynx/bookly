import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { UserProfile } from '@bookly/shared-types';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { PaginatedResult } from '../../common/interceptors/response-transform.interceptor';
import { PrismaService } from '../../database/prisma.service';
import { AuthService } from '../auth/auth.service';
import { serializeUserProfile } from '../auth/utils/user-serializer';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UploadAvatarDto } from './dto/upload-avatar.dto';

const USER_PROFILE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  hairType: true,
  styleNote: true,
  allergyNote: true,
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
        ...(dto.hairType !== undefined ? { hairType: dto.hairType } : {}),
        ...(dto.styleNote !== undefined ? { styleNote: dto.styleNote } : {}),
        ...(dto.allergyNote !== undefined
          ? { allergyNote: dto.allergyNote }
          : {}),
      },
      select: USER_PROFILE_SELECT,
    });

    return serializeUserProfile(updated, true);
  }

  async uploadMyAvatar(
    userId: string,
    dto: UploadAvatarDto,
  ): Promise<UserProfile> {
    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
      dto.dataUrl,
    );
    if (!match) {
      throw new BadRequestException({
        code: 'INVALID_AVATAR_FORMAT',
        message: 'Avatar must be a valid JPEG, PNG, or WebP base64 image',
      });
    }

    const declaredSubtype = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
      throw new BadRequestException({
        code: 'AVATAR_TOO_LARGE',
        message: 'Avatar image must be smaller than 2 MB',
      });
    }

    const detectedExt = this.detectImageExtension(buffer);
    if (!detectedExt) {
      throw new BadRequestException({
        code: 'INVALID_AVATAR_CONTENT',
        message: 'Uploaded file is not a valid JPEG, PNG, or WebP image',
      });
    }

    const normalizedDeclared =
      declaredSubtype === 'jpeg' ? 'jpg' : declaredSubtype;
    if (detectedExt !== normalizedDeclared) {
      throw new BadRequestException({
        code: 'INVALID_AVATAR_CONTENT',
        message: 'Image content does not match declared MIME type',
      });
    }

    const existing = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, avatarUrl: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const uploadsDir = join(process.cwd(), 'uploads', 'avatars');
    await mkdir(uploadsDir, { recursive: true });
    const filename = `${userId}-${randomUUID().slice(0, 8)}.${detectedExt}`;
    await writeFile(join(uploadsDir, filename), buffer);

    const nextAvatarUrl = `/uploads/avatars/${filename}`;
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: nextAvatarUrl },
      select: USER_PROFILE_SELECT,
    });

    await this.cleanupLocalAvatar(existing.avatarUrl);

    return serializeUserProfile(updated, true);
  }

  async removeMyAvatar(userId: string): Promise<UserProfile> {
    const existing = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, avatarUrl: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
      select: USER_PROFILE_SELECT,
    });

    await this.cleanupLocalAvatar(existing.avatarUrl);

    return serializeUserProfile(updated, true);
  }

  private detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return 'jpg';
    }
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return 'png';
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'webp';
    }
    return null;
  }

  private async cleanupLocalAvatar(avatarUrl: string | null): Promise<void> {
    if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
    const safeName = basename(avatarUrl);
    if (!safeName) return;
    try {
      await unlink(join(process.cwd(), 'uploads', 'avatars', safeName));
    } catch {
      // Ignore already-removed avatar files
    }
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

  async deleteMyAccount(
    userId: string,
    dto: DeleteAccountDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
      },
      select: {
        id: true,
        passwordHash: true,
        ownedBusinesses: {
          where: {
            deletedAt: null,
          },
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const isPasswordValid = await this.authService.verifyPassword(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new BadRequestException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect',
      });
    }

    if (user.ownedBusinesses.length > 0) {
      throw new BadRequestException({
        code: 'CANNOT_DELETE_BUSINESS_OWNER',
        message:
          'Please transfer or close your active business before deleting this account',
      });
    }

    const now = new Date();
    const anonymizedEmail = `deleted_${userId}@deleted.bookly.local`;

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          deletedAt: now,
          email: anonymizedEmail,
          fullName: 'Deleted User',
          phone: null,
          avatarUrl: null,
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return {
      message:
        'Account deleted successfully. All active sessions have been revoked.',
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
