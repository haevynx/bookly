import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessStatus,
  type CustomerPackageItem,
  CustomerPackageStatus,
  type ServicePackageItem,
} from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CreateServicePackageDto } from './dto/create-service-package.dto';
import { ListMyPackagesQueryDto } from './dto/list-my-packages-query.dto';

@Injectable()
export class PackagesService {
  constructor(private readonly prisma: PrismaService) {}

  async listBranchPackages(branchId: string): Promise<ServicePackageItem[]> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        deletedAt: null,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        id: true,
        businessId: true,
        business: { select: { name: true } },
      },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy chi nhánh',
      });
    }

    const rows = await this.prisma.servicePackage.findMany({
      where: {
        businessId: branch.businessId,
        isActive: true,
        OR: [{ branchId: null }, { branchId: branch.id }],
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return rows.map((pkg) => ({
      id: pkg.id,
      businessId: pkg.businessId,
      businessName: branch.business.name,
      branchId: pkg.branchId,
      name: pkg.name,
      description: pkg.description,
      totalSessions: pkg.totalSessions,
      priceAmount: pkg.priceAmount,
      originalPriceAmount: pkg.originalPriceAmount,
      savingsAmount: Math.max(0, pkg.originalPriceAmount - pkg.priceAmount),
      validityDays: pkg.validityDays,
      applicableServiceIds: Array.isArray(pkg.applicableServiceIds)
        ? pkg.applicableServiceIds.filter((s): s is string => typeof s === 'string')
        : [],
      isActive: pkg.isActive,
    }));
  }

  async listMyPackages(
    userId: string,
    query: ListMyPackagesQueryDto,
  ): Promise<CustomerPackageItem[]> {
    const now = new Date();
    const rows = await this.prisma.customerPackage.findMany({
      where: {
        userId,
        ...(query.businessId ? { businessId: query.businessId } : {}),
      },
      orderBy: [{ status: 'asc' }, { expiresAt: 'asc' }],
      include: {
        business: { select: { name: true } },
      },
    });

    const items = rows.map((row) => {
      const isExpired = row.expiresAt <= now;
      const effectiveStatus =
        row.status === 'ACTIVE' && isExpired
          ? CustomerPackageStatus.EXPIRED
          : (row.status as CustomerPackageStatus);
      const isUsable =
        effectiveStatus === CustomerPackageStatus.ACTIVE &&
        row.remainingSessions > 0 &&
        !isExpired;

      return {
        id: row.id,
        businessId: row.businessId,
        businessName: row.business.name,
        packageId: row.packageId,
        packageName: row.packageNameSnapshot,
        totalSessions: row.totalSessions,
        usedSessions: row.usedSessions,
        remainingSessions: row.remainingSessions,
        pricePaidAmount: row.pricePaidAmount,
        status: effectiveStatus,
        purchasedAt: row.purchasedAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        isUsable,
      };
    });

    return query.usableOnly ? items.filter((item) => item.isUsable) : items;
  }

  async claimPackage(
    userId: string,
    packageId: string,
  ): Promise<CustomerPackageItem> {
    const pkg = await this.prisma.servicePackage.findFirst({
      where: {
        id: packageId,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      include: {
        business: { select: { name: true } },
      },
    });

    if (!pkg) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy gói dịch vụ hoặc gói đã ngừng áp dụng',
      });
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + pkg.validityDays * 24 * 60 * 60 * 1000,
    );

    const created = await this.prisma.customerPackage.create({
      data: {
        userId,
        businessId: pkg.businessId,
        packageId: pkg.id,
        packageNameSnapshot: pkg.name,
        totalSessions: pkg.totalSessions,
        usedSessions: 0,
        remainingSessions: pkg.totalSessions,
        pricePaidAmount: pkg.priceAmount,
        status: CustomerPackageStatus.ACTIVE,
        purchasedAt: now,
        expiresAt,
      },
      include: {
        business: { select: { name: true } },
      },
    });

    return {
      id: created.id,
      businessId: created.businessId,
      businessName: created.business.name,
      packageId: created.packageId,
      packageName: created.packageNameSnapshot,
      totalSessions: created.totalSessions,
      usedSessions: created.usedSessions,
      remainingSessions: created.remainingSessions,
      pricePaidAmount: created.pricePaidAmount,
      status: CustomerPackageStatus.ACTIVE,
      purchasedAt: created.purchasedAt.toISOString(),
      expiresAt: created.expiresAt.toISOString(),
      isUsable: true,
    };
  }

  async listBusinessPackages(businessId: string) {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Business not found',
      });
    }

    const rows = await this.prisma.servicePackage.findMany({
      where: { businessId },
      orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { customerPackages: true } },
      },
    });

    return rows.map((pkg) => ({
      id: pkg.id,
      businessId: pkg.businessId,
      businessName: business.name,
      branchId: pkg.branchId,
      branchName: pkg.branch?.name ?? null,
      name: pkg.name,
      description: pkg.description,
      totalSessions: pkg.totalSessions,
      priceAmount: pkg.priceAmount,
      originalPriceAmount: pkg.originalPriceAmount,
      savingsAmount: Math.max(0, pkg.originalPriceAmount - pkg.priceAmount),
      validityDays: pkg.validityDays,
      applicableServiceIds: Array.isArray(pkg.applicableServiceIds)
        ? pkg.applicableServiceIds.filter((s): s is string => typeof s === 'string')
        : [],
      isActive: pkg.isActive,
      soldCount: pkg._count.customerPackages,
      createdAt: pkg.createdAt.toISOString(),
    }));
  }

  async createServicePackage(businessId: string, dto: CreateServicePackageDto) {
    if (dto.originalPriceAmount < dto.priceAmount) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Giá gốc phải lớn hơn hoặc bằng giá gói ưu đãi',
      });
    }

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: dto.branchId, businessId, deletedAt: null },
        select: { id: true },
      });
      if (!branch) {
        throw new NotFoundException({
          code: 'RESOURCE_NOT_FOUND',
          message: 'Chi nhánh không thuộc cửa hàng này',
        });
      }
    }

    const created = await this.prisma.servicePackage.create({
      data: {
        businessId,
        branchId: dto.branchId ?? null,
        name: dto.name,
        description: dto.description ?? null,
        totalSessions: dto.totalSessions,
        priceAmount: dto.priceAmount,
        originalPriceAmount: dto.originalPriceAmount,
        validityDays: dto.validityDays ?? 180,
      },
      include: {
        business: { select: { name: true } },
        branch: { select: { id: true, name: true } },
      },
    });

    return {
      id: created.id,
      businessId: created.businessId,
      businessName: created.business.name,
      branchId: created.branchId,
      branchName: created.branch?.name ?? null,
      name: created.name,
      description: created.description,
      totalSessions: created.totalSessions,
      priceAmount: created.priceAmount,
      originalPriceAmount: created.originalPriceAmount,
      savingsAmount: Math.max(0, created.originalPriceAmount - created.priceAmount),
      validityDays: created.validityDays,
      applicableServiceIds: [],
      isActive: created.isActive,
      soldCount: 0,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async updatePackageStatus(
    businessId: string,
    packageId: string,
    isActive: boolean,
  ) {
    const existing = await this.prisma.servicePackage.findFirst({
      where: { id: packageId, businessId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Service package not found',
      });
    }

    const updated = await this.prisma.servicePackage.update({
      where: { id: packageId },
      data: { isActive },
    });
    return { id: updated.id, isActive: updated.isActive };
  }
}
