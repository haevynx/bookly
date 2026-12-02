import { Injectable, NotFoundException } from '@nestjs/common';
import {
  BusinessCategory,
  BusinessStatus,
  type FavoriteBranchItem,
} from '@bookly/shared-types';
import { toNumberOrNull } from '../../common/utils/geo.helper';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async listMyFavorites(userId: string): Promise<FavoriteBranchItem[]> {
    const rows = await this.prisma.favoriteBranch.findMany({
      where: {
        userId,
        branch: {
          deletedAt: null,
          isActive: true,
          business: {
            deletedAt: null,
            status: BusinessStatus.ACTIVE,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        branch: {
          select: {
            id: true,
            name: true,
            slug: true,
            addressLine: true,
            district: true,
            city: true,
            latitude: true,
            longitude: true,
            ratingAvg: true,
            reviewCount: true,
            autoConfirmBookings: true,
            images: {
              orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
              select: { url: true },
            },
            business: {
              select: {
                id: true,
                name: true,
                slug: true,
                category: true,
                logoUrl: true,
                coverUrl: true,
              },
            },
          },
        },
      },
    });

    return rows.map((row) => ({
      branchId: row.branch.id,
      branchName: row.branch.name,
      branchSlug: row.branch.slug,
      addressLine: row.branch.addressLine,
      district: row.branch.district,
      city: row.branch.city,
      latitude: toNumberOrNull(row.branch.latitude),
      longitude: toNumberOrNull(row.branch.longitude),
      ratingAvg: Number(row.branch.ratingAvg),
      reviewCount: row.branch.reviewCount,
      autoConfirmBookings: row.branch.autoConfirmBookings,
      coverUrl:
        row.branch.images[0]?.url ?? row.branch.business.coverUrl ?? null,
      business: {
        id: row.branch.business.id,
        name: row.branch.business.name,
        slug: row.branch.business.slug,
        category: row.branch.business.category as BusinessCategory,
        logoUrl: row.branch.business.logoUrl,
      },
      favoritedAt: row.createdAt.toISOString(),
    }));
  }

  async addFavorite(
    userId: string,
    branchId: string,
  ): Promise<{ branchId: string; favorited: boolean }> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        deletedAt: null,
        isActive: true,
        business: {
          deletedAt: null,
          status: BusinessStatus.ACTIVE,
        },
      },
      select: { id: true },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    await this.prisma.favoriteBranch.upsert({
      where: { userId_branchId: { userId, branchId } },
      create: { userId, branchId },
      update: {},
    });

    return { branchId, favorited: true };
  }

  async removeFavorite(userId: string, branchId: string): Promise<void> {
    await this.prisma.favoriteBranch.deleteMany({
      where: { userId, branchId },
    });
  }
}
