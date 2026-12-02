import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, BusinessMemberRole } from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import type { RequestBusinessMembership } from '../auth/types/authenticated-user.type';
import { BusinessesService } from '../businesses/businesses.service';
import { AssignStaffServicesDto } from './dto/assign-staff-services.dto';
import { CreateStaffPortfolioImageDto } from './dto/create-staff-portfolio-image.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';

const STAFF_WITH_SERVICES_INCLUDE = {
  branch: {
    select: { id: true, name: true },
  },
  portfolioImages: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      staffId: true,
      url: true,
      caption: true,
      sortOrder: true,
      createdAt: true,
    },
  },
  staffServices: {
    select: {
      serviceId: true,
      durationOverrideMinutes: true,
      priceOverrideAmount: true,
      service: {
        select: {
          id: true,
          name: true,
          durationMinutes: true,
          priceAmount: true,
          currency: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
  ) {}

  async listStaff(
    businessId: string,
    branchIdFilter?: string,
    membership?: RequestBusinessMembership,
  ) {
    let effectiveBranchId = branchIdFilter;

    // Enforce branch scope for STAFF accounts assigned to a specific branch
    if (
      membership?.role === BusinessMemberRole.STAFF &&
      membership.branchId
    ) {
      if (branchIdFilter && branchIdFilter !== membership.branchId) {
        throw new ForbiddenException({
          code: 'TENANT_ACCESS_DENIED',
          message: 'You do not have access to staff in this branch',
        });
      }
      effectiveBranchId = membership.branchId;
    }

    return this.prisma.staff.findMany({
      where: {
        businessId,
        deletedAt: null,
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      },
      orderBy: [{ displayName: 'asc' }],
      include: STAFF_WITH_SERVICES_INCLUDE,
    });
  }

  async createStaff(businessId: string, dto: CreateStaffDto) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      dto.branchId,
    );

    if (dto.userId) {
      await this.assertUserAvailableForStaff(businessId, dto.userId);
    }

    return this.prisma.staff.create({
      data: {
        businessId,
        branchId: dto.branchId,
        userId: dto.userId ?? null,
        displayName: dto.displayName,
        title: dto.title ?? null,
        bio: dto.bio ?? null,
        avatarUrl: dto.avatarUrl ?? null,
        phone: dto.phone ?? null,
        isBookable: dto.isBookable ?? true,
        isActive: dto.isActive ?? true,
      },
      include: STAFF_WITH_SERVICES_INCLUDE,
    });
  }

  async updateStaff(
    businessId: string,
    staffId: string,
    dto: UpdateStaffDto,
  ) {
    await this.assertStaffBelongsToBusiness(businessId, staffId);

    if (dto.branchId) {
      await this.businessesService.assertBranchBelongsToBusiness(
        businessId,
        dto.branchId,
      );
    }

    if (dto.userId) {
      await this.assertUserAvailableForStaff(businessId, dto.userId, staffId);
    }

    return this.prisma.staff.update({
      where: { id: staffId },
      data: {
        ...(dto.branchId !== undefined ? { branchId: dto.branchId } : {}),
        ...(dto.userId !== undefined ? { userId: dto.userId } : {}),
        ...(dto.displayName !== undefined
          ? { displayName: dto.displayName }
          : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.isBookable !== undefined ? { isBookable: dto.isBookable } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: STAFF_WITH_SERVICES_INCLUDE,
    });
  }

  async deleteStaff(businessId: string, staffId: string): Promise<void> {
    await this.assertStaffBelongsToBusiness(businessId, staffId);

    const activeBookingCount = await this.prisma.booking.count({
      where: {
        staffId,
        deletedAt: null,
        status: {
          in: [
            BookingStatus.PENDING,
            BookingStatus.CONFIRMED,
            BookingStatus.IN_PROGRESS,
          ],
        },
        endAt: { gt: new Date() },
      },
    });

    if (activeBookingCount > 0) {
      throw new ConflictException({
        code: 'STAFF_HAS_ACTIVE_BOOKINGS',
        message: 'Cannot delete staff member while active upcoming bookings exist',
      });
    }

    await this.prisma.staff.update({
      where: { id: staffId },
      data: {
        isActive: false,
        isBookable: false,
        deletedAt: new Date(),
      },
    });
  }

  async assignStaffServices(
    businessId: string,
    staffId: string,
    dto: AssignStaffServicesDto,
  ) {
    await this.assertStaffBelongsToBusiness(businessId, staffId);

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
          message: 'One or more services were not found in this business',
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.staffService.deleteMany({
        where: { staffId },
      });

      if (dto.items.length > 0) {
        await tx.staffService.createMany({
          data: dto.items.map((item) => ({
            staffId,
            serviceId: item.serviceId,
            durationOverrideMinutes: item.durationOverrideMinutes ?? null,
            priceOverrideAmount: item.priceOverrideAmount ?? null,
          })),
        });
      }
    });

    return this.prisma.staff.findUniqueOrThrow({
      where: { id: staffId },
      include: STAFF_WITH_SERVICES_INCLUDE,
    });
  }

  async addPortfolioImage(
    businessId: string,
    staffId: string,
    dto: CreateStaffPortfolioImageDto,
  ) {
    await this.assertStaffBelongsToBusiness(businessId, staffId);

    const created = await this.prisma.staffPortfolioImage.create({
      data: {
        staffId,
        url: dto.url,
        caption: dto.caption ?? null,
        sortOrder: dto.sortOrder ?? 0,
      },
    });

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async deletePortfolioImage(
    businessId: string,
    staffId: string,
    imageId: string,
  ): Promise<void> {
    await this.assertStaffBelongsToBusiness(businessId, staffId);

    const existing = await this.prisma.staffPortfolioImage.findFirst({
      where: { id: imageId, staffId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Portfolio image not found for this staff member',
      });
    }

    await this.prisma.staffPortfolioImage.delete({ where: { id: imageId } });
  }

  async assertStaffBelongsToBusiness(
    businessId: string,
    staffId: string,
  ): Promise<{ id: string; branchId: string }> {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, businessId, deletedAt: null },
      select: { id: true, branchId: true },
    });

    if (!staff) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Staff member not found in this business',
      });
    }

    return staff;
  }

  private async assertUserAvailableForStaff(
    businessId: string,
    userId: string,
    excludeStaffId?: string,
  ): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, isActive: true },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Referenced user account not found',
      });
    }

    const existingLink = await this.prisma.staff.findFirst({
      where: {
        businessId,
        userId,
        deletedAt: null,
        ...(excludeStaffId ? { NOT: { id: excludeStaffId } } : {}),
      },
      select: { id: true },
    });

    if (existingLink) {
      throw new ConflictException({
        code: 'STAFF_USER_ALREADY_LINKED',
        message:
          'This user account is already linked to another staff profile in this business',
      });
    }
  }
}
