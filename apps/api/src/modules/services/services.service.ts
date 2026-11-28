import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { resolveEffectiveServicePricing } from '../../common/utils/service-pricing.helper';
import { PrismaService } from '../../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';
import { CreateServiceCategoryDto } from './dto/create-service-category.dto';
import { CreateServiceDto } from './dto/create-service.dto';
import { SyncBranchServicesDto } from './dto/sync-branch-services.dto';
import { UpdateBranchServiceDto } from './dto/update-branch-service.dto';
import { UpdateServiceCategoryDto } from './dto/update-service-category.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
  ) {}

  // ============================================================================
  // Service Categories
  // ============================================================================

  async listCategories(businessId: string) {
    return this.prisma.serviceCategory.findMany({
      where: { businessId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async createCategory(businessId: string, dto: CreateServiceCategoryDto) {
    return this.prisma.serviceCategory.create({
      data: {
        businessId,
        name: dto.name,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateCategory(
    businessId: string,
    categoryId: string,
    dto: UpdateServiceCategoryDto,
  ) {
    await this.assertCategoryBelongsToBusiness(businessId, categoryId);

    return this.prisma.serviceCategory.update({
      where: { id: categoryId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deleteCategory(businessId: string, categoryId: string): Promise<void> {
    await this.assertCategoryBelongsToBusiness(businessId, categoryId);

    await this.prisma.serviceCategory.update({
      where: { id: categoryId },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
    });
  }

  // ============================================================================
  // Business Base Services
  // ============================================================================

  async listServices(businessId: string) {
    return this.prisma.service.findMany({
      where: { businessId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async createService(businessId: string, dto: CreateServiceDto) {
    if (dto.categoryId) {
      await this.assertCategoryBelongsToBusiness(businessId, dto.categoryId);
    }

    return this.prisma.$transaction(async (tx) => {
      const service = await tx.service.create({
        data: {
          businessId,
          categoryId: dto.categoryId ?? null,
          name: dto.name,
          description: dto.description ?? null,
          durationMinutes: dto.durationMinutes,
          bufferAfterMinutes: dto.bufferAfterMinutes ?? null,
          priceAmount: dto.priceAmount,
          currency: dto.currency ?? 'VND',
          isActive: dto.isActive ?? true,
          sortOrder: dto.sortOrder ?? 0,
        },
        include: {
          category: {
            select: { id: true, name: true },
          },
        },
      });

      if (dto.enableForAllBranches) {
        const branches = await tx.branch.findMany({
          where: { businessId, deletedAt: null, isActive: true },
          select: { id: true },
        });

        if (branches.length > 0) {
          await tx.branchService.createMany({
            data: branches.map((b) => ({
              branchId: b.id,
              serviceId: service.id,
              isAvailable: true,
            })),
            skipDuplicates: true,
          });
        }
      }

      return service;
    });
  }

  async updateService(
    businessId: string,
    serviceId: string,
    dto: UpdateServiceDto,
  ) {
    await this.assertServiceBelongsToBusiness(businessId, serviceId);

    if (dto.categoryId) {
      await this.assertCategoryBelongsToBusiness(businessId, dto.categoryId);
    }

    return this.prisma.service.update({
      where: { id: serviceId },
      data: {
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.durationMinutes !== undefined
          ? { durationMinutes: dto.durationMinutes }
          : {}),
        ...(dto.bufferAfterMinutes !== undefined
          ? { bufferAfterMinutes: dto.bufferAfterMinutes }
          : {}),
        ...(dto.priceAmount !== undefined
          ? { priceAmount: dto.priceAmount }
          : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async deleteService(businessId: string, serviceId: string): Promise<void> {
    await this.assertServiceBelongsToBusiness(businessId, serviceId);

    await this.prisma.service.update({
      where: { id: serviceId },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
    });
  }

  // ============================================================================
  // Branch Services (Per-Branch Menu & Price/Duration Overrides)
  // ============================================================================

  async listBranchServices(businessId: string, branchId: string) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );

    const rows = await this.prisma.branchService.findMany({
      where: {
        branchId,
        service: {
          businessId,
          deletedAt: null,
        },
      },
      orderBy: [{ service: { sortOrder: 'asc' } }, { service: { name: 'asc' } }],
      include: {
        service: {
          select: {
            id: true,
            name: true,
            durationMinutes: true,
            bufferAfterMinutes: true,
            priceAmount: true,
            currency: true,
            isActive: true,
            category: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    return rows.map((row) => {
      const effective = resolveEffectiveServicePricing({
        basePriceAmount: row.service.priceAmount,
        baseDurationMinutes: row.service.durationMinutes,
        branchPriceOverrideAmount: row.priceOverrideAmount,
        branchDurationOverrideMinutes: row.durationOverrideMinutes,
      });

      return {
        branchId: row.branchId,
        serviceId: row.serviceId,
        isAvailable: row.isAvailable,
        priceOverrideAmount: row.priceOverrideAmount,
        durationOverrideMinutes: row.durationOverrideMinutes,
        effectivePriceAmount: effective.effectivePriceAmount,
        effectiveDurationMinutes: effective.effectiveDurationMinutes,
        service: row.service,
      };
    });
  }

  async syncBranchServices(
    businessId: string,
    branchId: string,
    dto: SyncBranchServicesDto,
  ) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );

    const serviceIds = dto.items.map((item) => item.serviceId);
    const uniqueIds = new Set(serviceIds);
    if (uniqueIds.size !== serviceIds.length) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Duplicate serviceId entries are not allowed',
      });
    }

    if (serviceIds.length > 0) {
      const validServices = await this.prisma.service.findMany({
        where: {
          id: { in: serviceIds },
          businessId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (validServices.length !== serviceIds.length) {
        throw new NotFoundException({
          code: 'RESOURCE_NOT_FOUND',
          message:
            'One or more services were not found in this business',
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.branchService.deleteMany({
        where: {
          branchId,
          ...(serviceIds.length > 0
            ? { serviceId: { notIn: serviceIds } }
            : {}),
        },
      });

      for (const item of dto.items) {
        await tx.branchService.upsert({
          where: {
            branchId_serviceId: {
              branchId,
              serviceId: item.serviceId,
            },
          },
          create: {
            branchId,
            serviceId: item.serviceId,
            isAvailable: item.isAvailable,
            priceOverrideAmount: item.priceOverrideAmount ?? null,
            durationOverrideMinutes: item.durationOverrideMinutes ?? null,
          },
          update: {
            isAvailable: item.isAvailable,
            priceOverrideAmount: item.priceOverrideAmount ?? null,
            durationOverrideMinutes: item.durationOverrideMinutes ?? null,
          },
        });
      }
    });

    return this.listBranchServices(businessId, branchId);
  }

  async upsertSingleBranchService(
    businessId: string,
    branchId: string,
    serviceId: string,
    dto: UpdateBranchServiceDto,
  ) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );
    const service = await this.assertServiceBelongsToBusiness(
      businessId,
      serviceId,
    );

    const row = await this.prisma.branchService.upsert({
      where: {
        branchId_serviceId: { branchId, serviceId },
      },
      create: {
        branchId,
        serviceId,
        isAvailable: dto.isAvailable ?? true,
        priceOverrideAmount: dto.priceOverrideAmount ?? null,
        durationOverrideMinutes: dto.durationOverrideMinutes ?? null,
      },
      update: {
        ...(dto.isAvailable !== undefined
          ? { isAvailable: dto.isAvailable }
          : {}),
        ...(dto.priceOverrideAmount !== undefined
          ? { priceOverrideAmount: dto.priceOverrideAmount }
          : {}),
        ...(dto.durationOverrideMinutes !== undefined
          ? { durationOverrideMinutes: dto.durationOverrideMinutes }
          : {}),
      },
    });

    const effective = resolveEffectiveServicePricing({
      basePriceAmount: service.priceAmount,
      baseDurationMinutes: service.durationMinutes,
      branchPriceOverrideAmount: row.priceOverrideAmount,
      branchDurationOverrideMinutes: row.durationOverrideMinutes,
    });

    return {
      ...row,
      effectivePriceAmount: effective.effectivePriceAmount,
      effectiveDurationMinutes: effective.effectiveDurationMinutes,
    };
  }

  // ============================================================================
  // Validation Helpers
  // ============================================================================

  private async assertCategoryBelongsToBusiness(
    businessId: string,
    categoryId: string,
  ): Promise<void> {
    const category = await this.prisma.serviceCategory.findFirst({
      where: { id: categoryId, businessId, deletedAt: null },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Service category not found in this business',
      });
    }
  }

  private async assertServiceBelongsToBusiness(
    businessId: string,
    serviceId: string,
  ) {
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, businessId, deletedAt: null },
      select: { id: true, priceAmount: true, durationMinutes: true },
    });

    if (!service) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Service not found in this business',
      });
    }

    return service;
  }
}
