import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  let service: FavoritesService;
  let prisma: {
    branch: { findFirst: jest.Mock };
    favoriteBranch: {
      findMany: jest.Mock;
      upsert: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      branch: { findFirst: jest.fn() },
      favoriteBranch: {
        findMany: jest.fn(),
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [FavoritesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(FavoritesService);
  });

  it('throws NotFoundException when favoriting an inactive or missing branch', async () => {
    prisma.branch.findFirst.mockResolvedValue(null);

    await expect(service.addFavorite('user-1', 'br-missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('idempotently upserts favorite branch', async () => {
    prisma.branch.findFirst.mockResolvedValue({ id: 'br-1' });
    prisma.favoriteBranch.upsert.mockResolvedValue({});

    const res = await service.addFavorite('user-1', 'br-1');

    expect(res).toEqual({ branchId: 'br-1', favorited: true });
    expect(prisma.favoriteBranch.upsert).toHaveBeenCalledWith({
      where: { userId_branchId: { userId: 'user-1', branchId: 'br-1' } },
      create: { userId: 'user-1', branchId: 'br-1' },
      update: {},
    });
  });

  it('removes favorite cleanly', async () => {
    prisma.favoriteBranch.deleteMany.mockResolvedValue({ count: 1 });

    await service.removeFavorite('user-1', 'br-1');

    expect(prisma.favoriteBranch.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', branchId: 'br-1' },
    });
  });
});
