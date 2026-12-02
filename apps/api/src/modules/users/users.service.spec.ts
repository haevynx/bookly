import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service';
import { AuthService } from '../auth/auth.service';
import { UsersService } from './users.service';

describe('UsersService.deleteMyAccount', () => {
  let service: UsersService;
  let prisma: {
    user: { findFirst: jest.Mock; update: jest.Mock };
    refreshToken: { updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let authService: {
    verifyPassword: jest.Mock;
    hashPassword: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: jest.fn().mockResolvedValue([{}, { count: 2 }]),
    };

    authService = {
      verifyPassword: jest.fn(),
      hashPassword: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuthService, useValue: authService },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  it('throws NotFoundException when user does not exist', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteMyAccount('user-1', { password: 'Password123!' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException when current password is invalid', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-1',
      passwordHash: 'hashed',
      ownedBusinesses: [],
    });
    authService.verifyPassword.mockResolvedValue(false);

    await expect(
      service.deleteMyAccount('user-1', { password: 'WrongPassword!' }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('blocks deletion when user still owns an active business', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'owner-1',
      passwordHash: 'hashed',
      ownedBusinesses: [{ id: 'biz-1' }],
    });
    authService.verifyPassword.mockResolvedValue(true);

    await expect(
      service.deleteMyAccount('owner-1', { password: 'OwnerPass123!' }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('soft-deletes, anonymizes PII, and revokes all refresh tokens in a transaction', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'cust-1',
      passwordHash: 'hashed',
      ownedBusinesses: [],
    });
    authService.verifyPassword.mockResolvedValue(true);

    const result = await service.deleteMyAccount('cust-1', {
      password: 'Customer123!',
    });

    expect(result.message).toContain('Account deleted successfully');
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cust-1' },
        data: expect.objectContaining({
          isActive: false,
          email: 'deleted_cust-1@deleted.bookly.local',
          fullName: 'Deleted User',
          phone: null,
          avatarUrl: null,
          deletedAt: expect.any(Date),
        }),
      }),
    );
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'cust-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
