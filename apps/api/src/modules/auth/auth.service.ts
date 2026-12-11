import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import type {
  AuthResponseData,
  ForgotPasswordResponse,
  PlatformRole,
} from '@bookly/shared-types';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { MailService } from '../../common/mail/mail.service';
import type { AppEnv } from '../../config/env.validation';
import { PrismaService } from '../../database/prisma.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import type { JwtAccessPayload } from './types/authenticated-user.type';
import { serializeUserProfile } from './utils/user-serializer';

export interface SessionClientMeta {
  deviceInfo?: string;
  ipAddress?: string;
}

const USER_WITH_MEMBERSHIPS_SELECT = {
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

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<AppEnv, true>,
    @Optional() private readonly mailService?: MailService,
  ) {}

  async register(
    dto: RegisterDto,
    meta: SessionClientMeta,
  ): Promise<AuthResponseData> {
    const existingEmail = await this.prisma.user.findFirst({
      where: {
        email: dto.email,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (existingEmail) {
      throw new ConflictException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'An account with this email already exists',
      });
    }

    if (dto.phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: {
          phone: dto.phone,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (existingPhone) {
        throw new ConflictException({
          code: 'PHONE_ALREADY_EXISTS',
          message: 'An account with this phone number already exists',
        });
      }
    }

    const passwordHash = await this.hashPassword(dto.password);
    const { rawToken, tokenHash, expiresAt } = this.createRefreshTokenMaterial();
    const familyId = randomUUID();

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const createdUser = await tx.user.create({
          data: {
            email: dto.email,
            passwordHash,
            fullName: dto.fullName,
            phone: dto.phone ?? null,
          },
          select: USER_WITH_MEMBERSHIPS_SELECT,
        });

        await tx.refreshToken.create({
          data: {
            userId: createdUser.id,
            tokenHash,
            familyId,
            deviceInfo: meta.deviceInfo?.slice(0, 255) ?? null,
            ipAddress: meta.ipAddress?.slice(0, 45) ?? null,
            expiresAt,
          },
        });

        return createdUser;
      });

      const accessToken = await this.signAccessToken(
        user.id,
        user.platformRole as PlatformRole,
      );

      return {
        user: serializeUserProfile(user, true),
        tokens: {
          accessToken,
          refreshToken: rawToken,
          accessTokenExpiresIn: this.getAccessTokenExpiresInSeconds(),
        },
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'An account with this email or phone already exists',
        });
      }
      throw error;
    }
  }

  async login(
    dto: LoginDto,
    meta: SessionClientMeta,
  ): Promise<AuthResponseData> {
    const user = await this.prisma.user.findFirst({
      where: {
        email: dto.email,
        deletedAt: null,
      },
      select: {
        ...USER_WITH_MEMBERSHIPS_SELECT,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const passwordMatches = await this.verifyPassword(
      user.passwordHash,
      dto.password,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (!user.isActive) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_DISABLED',
        message: 'Your account has been suspended',
      });
    }

    const { rawToken, tokenHash, expiresAt } = this.createRefreshTokenMaterial();
    const familyId = randomUUID();

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        familyId,
        deviceInfo: meta.deviceInfo?.slice(0, 255) ?? null,
        ipAddress: meta.ipAddress?.slice(0, 45) ?? null,
        expiresAt,
      },
    });

    const accessToken = await this.signAccessToken(
      user.id,
      user.platformRole as PlatformRole,
    );

    return {
      user: serializeUserProfile(user, true),
      tokens: {
        accessToken,
        refreshToken: rawToken,
        accessTokenExpiresIn: this.getAccessTokenExpiresInSeconds(),
      },
    };
  }

  async refresh(
    dto: RefreshTokenDto,
    meta: SessionClientMeta,
  ): Promise<AuthResponseData> {
    const incomingHash = this.hashRefreshToken(dto.refreshToken);

    const existingToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: incomingHash },
      include: {
        user: {
          select: {
            ...USER_WITH_MEMBERSHIPS_SELECT,
            deletedAt: true,
          },
        },
      },
    });

    if (!existingToken) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Invalid refresh token',
      });
    }

    // Reuse Detection: a previously rotated or revoked token was presented again.
    // Revoke every token in the same family to protect the user from stolen tokens.
    if (existingToken.revokedAt !== null) {
      await this.revokeTokenFamily(existingToken.familyId);
      this.logger.warn(
        {
          userId: existingToken.userId,
          familyId: existingToken.familyId,
          ipAddress: meta.ipAddress,
        },
        'Refresh token reuse detected; revoked entire token family',
      );
      throw new UnauthorizedException({
        code: 'TOKEN_REUSE_DETECTED',
        message: 'Refresh token reuse detected. Please log in again.',
      });
    }

    const now = new Date();
    if (existingToken.expiresAt <= now) {
      await this.prisma.refreshToken.update({
        where: { id: existingToken.id },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException({
        code: 'TOKEN_EXPIRED',
        message: 'Refresh token has expired. Please log in again.',
      });
    }

    if (!existingToken.user.isActive || existingToken.user.deletedAt !== null) {
      await this.revokeTokenFamily(existingToken.familyId);
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'User account is inactive or no longer exists',
      });
    }

    const { rawToken, tokenHash, expiresAt } = this.createRefreshTokenMaterial();

    const rotated = await this.prisma.$transaction(async (tx) => {
      const replacement = await tx.refreshToken.create({
        data: {
          userId: existingToken.userId,
          tokenHash,
          familyId: existingToken.familyId,
          deviceInfo: meta.deviceInfo?.slice(0, 255) ?? existingToken.deviceInfo,
          ipAddress: meta.ipAddress?.slice(0, 45) ?? existingToken.ipAddress,
          expiresAt,
        },
        select: { id: true },
      });

      const updatedOld = await tx.refreshToken.updateMany({
        where: {
          id: existingToken.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
          replacedByTokenId: replacement.id,
        },
      });

      return updatedOld.count === 1;
    });

    // Guard against two concurrent refresh requests racing with the same token
    if (!rotated) {
      await this.revokeTokenFamily(existingToken.familyId);
      throw new UnauthorizedException({
        code: 'TOKEN_REUSE_DETECTED',
        message: 'Refresh token reuse detected. Please log in again.',
      });
    }

    const accessToken = await this.signAccessToken(
      existingToken.user.id,
      existingToken.user.platformRole as PlatformRole,
    );

    return {
      user: serializeUserProfile(existingToken.user, true),
      tokens: {
        accessToken,
        refreshToken: rawToken,
        accessTokenExpiresIn: this.getAccessTokenExpiresInSeconds(),
      },
    };
  }

  async logout(userId: string, dto: LogoutDto): Promise<void> {
    const tokenHash = this.hashRefreshToken(dto.refreshToken);

    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async hashPassword(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, {
      type: argon2.argon2id,
    });
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<ForgotPasswordResponse> {
    const expiresInMinutes = 15;
    const genericResponse: ForgotPasswordResponse = {
      message:
        'If an account exists for this email, a 6-digit verification code has been issued.',
      expiresInMinutes,
    };

    const user = await this.prisma.user.findFirst({
      where: {
        email: dto.email,
        deletedAt: null,
        isActive: true,
      },
      select: { id: true, email: true },
    });

    if (!user) {
      return genericResponse;
    }

    const otp = String(randomInt(100_000, 1_000_000));
    const codeHash = this.hashRefreshToken(`otp:${user.id}:${otp}`);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInMinutes * 60 * 1000);

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      }),
      this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          codeHash,
          expiresAt,
        },
      }),
    ]);

    if (this.mailService) {
      await this.mailService.sendPasswordResetOtp({
        to: user.email,
        otp,
        expiresInMinutes,
      });
    } else {
      const nodeEnv = this.configService.get('NODE_ENV', { infer: true });
      if (nodeEnv !== 'production') {
        this.logger.log(
          `[PasswordReset] Issued 6-digit OTP for ${user.email}: ${otp} (expires in ${expiresInMinutes}m)`,
        );
      } else {
        this.logger.log(
          `[PasswordReset] Issued password reset OTP for user ${user.id}`,
        );
      }
    }

    return genericResponse;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const user = await this.prisma.user.findFirst({
      where: {
        email: dto.email,
        deletedAt: null,
        isActive: true,
      },
      select: { id: true },
    });

    if (!user) {
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_OTP',
        message: 'Verification code is invalid or has expired',
      });
    }

    const now = new Date();
    const tokenRecord = await this.prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!tokenRecord) {
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_OTP',
        message: 'Verification code is invalid or has expired',
      });
    }

    const MAX_OTP_ATTEMPTS = 5;
    if (tokenRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await this.prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });
      throw new BadRequestException({
        code: 'OTP_MAX_ATTEMPTS_EXCEEDED',
        message: 'Too many invalid verification attempts. Please request a new code.',
      });
    }

    const candidateHash = this.hashRefreshToken(`otp:${user.id}:${dto.otp}`);
    if (candidateHash !== tokenRecord.codeHash) {
      const nextAttempts = tokenRecord.attempts + 1;
      await this.prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: {
          attempts: nextAttempts,
          ...(nextAttempts >= MAX_OTP_ATTEMPTS ? { usedAt: now } : {}),
        },
      });
      throw new BadRequestException({
        code:
          nextAttempts >= MAX_OTP_ATTEMPTS
            ? 'OTP_MAX_ATTEMPTS_EXCEEDED'
            : 'INVALID_OR_EXPIRED_OTP',
        message:
          nextAttempts >= MAX_OTP_ATTEMPTS
            ? 'Too many invalid verification attempts. Please request a new code.'
            : 'Verification code is invalid or has expired',
      });
    }

    const newPasswordHash = await this.hashPassword(dto.newPassword);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return {
      message:
        'Password has been reset successfully. Please sign in with your new password.',
    };
  }

  async verifyPassword(
    passwordHash: string,
    plainPassword: string,
  ): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash, plainPassword);
    } catch {
      return false;
    }
  }

  private async revokeTokenFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  private createRefreshTokenMaterial(): {
    rawToken: string;
    tokenHash: string;
    expiresAt: Date;
  } {
    const rawToken = `rt_${randomBytes(48).toString('base64url')}`;
    const tokenHash = this.hashRefreshToken(rawToken);
    const ttlDays = this.configService.get('REFRESH_TOKEN_EXPIRES_IN_DAYS', {
      infer: true,
    });
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    return { rawToken, tokenHash, expiresAt };
  }

  private hashRefreshToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private getAccessTokenExpiresInSeconds(): number {
    return this.configService.get('JWT_ACCESS_EXPIRES_IN_SECONDS', {
      infer: true,
    });
  }

  private async signAccessToken(
    userId: string,
    role: PlatformRole,
  ): Promise<string> {
    const payload: JwtAccessPayload = {
      sub: userId,
      role,
      type: 'access',
    };

    return this.jwtService.signAsync(payload, {
      secret: this.configService.get('JWT_ACCESS_SECRET', { infer: true }),
      expiresIn: this.getAccessTokenExpiresInSeconds(),
    });
  }
}
