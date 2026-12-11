import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BookingStatus,
  BusinessMemberRole,
  BusinessStatus,
  type QuickSlotPreview,
} from '@bookly/shared-types';
import { isUUID } from 'class-validator';
import type { PaginatedResult } from '../../common/interceptors/response-transform.interceptor';
import { calculateDistanceKm, toNumberOrNull } from '../../common/utils/geo.helper';
import { resolveEffectiveServicePricing } from '../../common/utils/service-pricing.helper';
import { slugifyText } from '../../common/utils/slug.helper';
import { PrismaService } from '../../database/prisma.service';
import {
  getLocalDateParts,
  localDateMinuteToUtc,
  minutesToHHMM,
} from '../schedules/utils/timezone.helper';
import { AddBusinessMemberDto } from './dto/add-business-member.dto';
import { CreateBranchImageDto } from './dto/create-branch-image.dto';
import { CreateBranchDto } from './dto/create-branch.dto';
import { CreateBusinessDto } from './dto/create-business.dto';
import { ListBusinessesQueryDto } from './dto/list-businesses-query.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { UpdateBusinessStatusDto } from './dto/update-business-status.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';

const ALLOWED_BUSINESS_SORT_FIELDS = new Set([
  'createdAt',
  'name',
  'rating',
  'nearest',
]);

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================================
  // Public Discovery (Customer-facing)
  // ============================================================================

  async listPublicBusinesses(
    query: ListBusinessesQueryDto,
  ): Promise<PaginatedResult<unknown>> {
    const branchFilter: Prisma.BranchWhereInput = {
      deletedAt: null,
      isActive: true,
      ...(query.city
        ? { city: { contains: query.city, mode: 'insensitive' } }
        : {}),
      ...(query.district
        ? { district: { contains: query.district, mode: 'insensitive' } }
        : {}),
    };

    const where: Prisma.BusinessWhereInput = {
      deletedAt: null,
      status: BusinessStatus.ACTIVE,
      ...(query.category ? { category: query.category } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              {
                branches: {
                  some: {
                    deletedAt: null,
                    isActive: true,
                    OR: [
                      { name: { contains: query.search, mode: 'insensitive' } },
                      {
                        addressLine: {
                          contains: query.search,
                          mode: 'insensitive',
                        },
                      },
                      {
                        district: {
                          contains: query.search,
                          mode: 'insensitive',
                        },
                      },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
      ...(query.city || query.district
        ? { branches: { some: branchFilter } }
        : {}),
    };

    const sortBy =
      query.sortBy && ALLOWED_BUSINESS_SORT_FIELDS.has(query.sortBy)
        ? query.sortBy
        : 'createdAt';
    const hasCoords =
      typeof query.lat === 'number' && typeof query.lng === 'number';
    const skip = (query.page - 1) * query.limit;

    const orderBy: Prisma.BusinessOrderByWithRelationInput[] =
      sortBy === 'rating'
        ? [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }, { createdAt: 'desc' }]
        : sortBy === 'name'
          ? [{ name: query.sortOrder }]
          : [{ createdAt: query.sortOrder }];

    const needsFullScan =
      (sortBy === 'nearest' && hasCoords) || Boolean(query.availableToday);

    const [rawItems, total] = await this.prisma.$transaction([
      this.prisma.business.findMany({
        where,
        orderBy,
        ...(needsFullScan ? {} : { skip, take: query.limit }),
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          description: true,
          logoUrl: true,
          coverUrl: true,
          phone: true,
          ratingAvg: true,
          reviewCount: true,
          branches: {
            where: branchFilter,
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              name: true,
              slug: true,
              addressLine: true,
              ward: true,
              district: true,
              city: true,
              latitude: true,
              longitude: true,
              timezone: true,
              currency: true,
              slotIntervalMinutes: true,
              minAdvanceBookingMinutes: true,
              autoConfirmBookings: true,
              ratingAvg: true,
              reviewCount: true,
            },
          },
        },
      }),
      this.prisma.business.count({ where }),
    ]);

    const allBranches = rawItems.flatMap((biz) => biz.branches);
    const quickSlotsByBranchId =
      await this.computeQuickSlotsForBranches(allBranches);

    const enriched = rawItems.map((biz) => {
      const branches = biz.branches.map((branch) => {
        const lat = toNumberOrNull(branch.latitude);
        const lng = toNumberOrNull(branch.longitude);
        const distanceKm =
          hasCoords && lat !== null && lng !== null
            ? calculateDistanceKm(query.lat!, query.lng!, lat, lng)
            : null;
        const quick = quickSlotsByBranchId.get(branch.id) ?? {
          hasAvailableToday: false,
          nextAvailableSlots: [],
        };
        return {
          ...branch,
          latitude: lat,
          longitude: lng,
          ratingAvg: Number(branch.ratingAvg),
          distanceKm,
          hasAvailableToday: quick.hasAvailableToday,
          nextAvailableSlots: quick.nextAvailableSlots,
        };
      });

      const validDistances = branches
        .map((b) => b.distanceKm)
        .filter((d): d is number => d !== null);
      const nearestDistanceKm =
        validDistances.length > 0 ? Math.min(...validDistances) : null;
      const primaryBranch = branches[0];
      const hasAvailableToday = branches.some((b) => b.hasAvailableToday);
      const nextAvailableSlots =
        branches.find((b) => b.hasAvailableToday)?.nextAvailableSlots ??
        primaryBranch?.nextAvailableSlots ??
        [];

      return {
        ...biz,
        ratingAvg: Number(biz.ratingAvg),
        nearestDistanceKm,
        hasAvailableToday,
        nextAvailableSlots,
        branches,
      };
    });

    const filtered = query.availableToday
      ? enriched.filter((b) => b.hasAvailableToday)
      : enriched;

    const sortedAll =
      sortBy === 'nearest' && hasCoords
        ? [...filtered].sort((a, b) => {
            if (a.nearestDistanceKm === null && b.nearestDistanceKm === null) {
              return b.ratingAvg - a.ratingAvg;
            }
            if (a.nearestDistanceKm === null) return 1;
            if (b.nearestDistanceKm === null) return -1;
            return a.nearestDistanceKm - b.nearestDistanceKm;
          })
        : filtered;

    const effectiveTotal = query.availableToday ? sortedAll.length : total;
    const pagedItems = needsFullScan
      ? sortedAll.slice(skip, skip + query.limit)
      : sortedAll;

    return {
      items: pagedItems,
      pagination: {
        page: query.page,
        limit: query.limit,
        total: effectiveTotal,
        totalPages: Math.ceil(effectiveTotal / query.limit),
      },
    };
  }

  private async computeQuickSlotsForBranches(
    branches: Array<{
      id: string;
      timezone: string;
      slotIntervalMinutes: number;
      minAdvanceBookingMinutes: number;
    }>,
  ): Promise<
    Map<
      string,
      { hasAvailableToday: boolean; nextAvailableSlots: QuickSlotPreview[] }
    >
  > {
    const result = new Map<
      string,
      { hasAvailableToday: boolean; nextAvailableSlots: QuickSlotPreview[] }
    >();
    if (branches.length === 0) return result;

    const now = new Date();
    const branchIds = branches.map((b) => b.id);
    const windowEnd = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const [operatingHours, staffList, activeBookings] = await Promise.all([
      this.prisma.branchOperatingHour.findMany({
        where: { branchId: { in: branchIds } },
      }),
      this.prisma.staff.findMany({
        where: {
          branchId: { in: branchIds },
          deletedAt: null,
          isActive: true,
          isBookable: true,
        },
        select: {
          id: true,
          branchId: true,
          schedules: true,
        },
      }),
      this.prisma.booking.findMany({
        where: {
          branchId: { in: branchIds },
          deletedAt: null,
          status: {
            in: [
              BookingStatus.PENDING,
              BookingStatus.CONFIRMED,
              BookingStatus.IN_PROGRESS,
            ],
          },
          startAt: { lt: windowEnd },
          occupiedEndAt: { gt: now },
        },
        select: {
          branchId: true,
          staffId: true,
          startAt: true,
          occupiedEndAt: true,
        },
      }),
    ]);

    const hoursByBranch = new Map<string, typeof operatingHours>();
    for (const h of operatingHours) {
      const list = hoursByBranch.get(h.branchId) ?? [];
      list.push(h);
      hoursByBranch.set(h.branchId, list);
    }

    const staffByBranch = new Map<string, typeof staffList>();
    for (const s of staffList) {
      const list = staffByBranch.get(s.branchId) ?? [];
      list.push(s);
      staffByBranch.set(s.branchId, list);
    }

    const bookingsByStaff = new Map<string, typeof activeBookings>();
    for (const bk of activeBookings) {
      const list = bookingsByStaff.get(bk.staffId) ?? [];
      list.push(bk);
      bookingsByStaff.set(bk.staffId, list);
    }

    const PREVIEW_DURATION_MIN = 30;
    const MAX_PREVIEW_SLOTS = 4;

    for (const branch of branches) {
      const tz = branch.timezone || 'Asia/Ho_Chi_Minh';
      const todayLocal = getLocalDateParts(now, tz);
      const tomorrowRef = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const tomorrowLocal = getLocalDateParts(tomorrowRef, tz);
      const minStartMs =
        now.getTime() + (branch.minAdvanceBookingMinutes ?? 30) * 60_000;
      const step = Math.max(15, branch.slotIntervalMinutes || 30);

      const bHours = hoursByBranch.get(branch.id) ?? [];
      const bStaff = staffByBranch.get(branch.id) ?? [];

      const findSlotsForDay = (
        dateStr: string,
        dayOfWeek: number,
      ): QuickSlotPreview[] => {
        const dayHours = bHours.find((h) => h.dayOfWeek === dayOfWeek);
        if (
          !dayHours ||
          dayHours.isClosed ||
          dayHours.openMinute == null ||
          dayHours.closeMinute == null
        ) {
          return [];
        }

        const workingStaff = bStaff
          .map((st) => ({
            id: st.id,
            sched: st.schedules.find(
              (sc) => sc.dayOfWeek === dayOfWeek && sc.isWorking,
            ),
          }))
          .filter(
            (
              entry,
            ): entry is {
              id: string;
              sched: NonNullable<typeof entry.sched>;
            } =>
              Boolean(
                entry.sched &&
                  entry.sched.startMinute != null &&
                  entry.sched.endMinute != null,
              ),
          );

        if (workingStaff.length === 0) return [];

        const slots: QuickSlotPreview[] = [];
        const openMin = dayHours.openMinute;
        const closeMin = dayHours.closeMinute;

        for (
          let m = openMin;
          m + PREVIEW_DURATION_MIN <= closeMin &&
          slots.length < MAX_PREVIEW_SLOTS;
          m += step
        ) {
          const slotStartUtc = localDateMinuteToUtc(dateStr, m, tz);
          if (slotStartUtc.getTime() < minStartMs) continue;
          const slotEndMs =
            slotStartUtc.getTime() + PREVIEW_DURATION_MIN * 60_000;

          const hasFreeStaff = workingStaff.some(({ id, sched }) => {
            const stStart = sched.startMinute!;
            const stEnd = sched.endMinute!;
            if (m < stStart || m + PREVIEW_DURATION_MIN > stEnd) return false;
            if (
              sched.breakStartMinute != null &&
              sched.breakEndMinute != null &&
              m < sched.breakEndMinute &&
              m + PREVIEW_DURATION_MIN > sched.breakStartMinute
            ) {
              return false;
            }
            const staffBookings = bookingsByStaff.get(id) ?? [];
            return !staffBookings.some(
              (bk) =>
                slotStartUtc.getTime() < bk.occupiedEndAt.getTime() &&
                slotEndMs > bk.startAt.getTime(),
            );
          });

          if (hasFreeStaff) {
            slots.push({
              date: dateStr,
              localStartTime: minutesToHHMM(m),
              startAt: slotStartUtc.toISOString(),
            });
          }
        }
        return slots;
      };

      const todaySlots = findSlotsForDay(
        todayLocal.dateStr,
        todayLocal.dayOfWeek,
      );
      if (todaySlots.length > 0) {
        result.set(branch.id, {
          hasAvailableToday: true,
          nextAvailableSlots: todaySlots,
        });
      } else {
        const tomorrowSlots = findSlotsForDay(
          tomorrowLocal.dateStr,
          tomorrowLocal.dayOfWeek,
        );
        result.set(branch.id, {
          hasAvailableToday: false,
          nextAvailableSlots: tomorrowSlots,
        });
      }
    }

    return result;
  }

  async getPublicBusinessDetail(businessIdOrSlug: string) {
    const business = await this.prisma.business.findFirst({
      where: {
        deletedAt: null,
        status: BusinessStatus.ACTIVE,
        ...(isUUID(businessIdOrSlug)
          ? { id: businessIdOrSlug }
          : { slug: businessIdOrSlug.toLowerCase() }),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        description: true,
        logoUrl: true,
        coverUrl: true,
        phone: true,
        email: true,
        ratingAvg: true,
        reviewCount: true,
        branches: {
          where: { deletedAt: null, isActive: true },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            name: true,
            slug: true,
            phone: true,
            addressLine: true,
            ward: true,
            district: true,
            city: true,
            latitude: true,
            longitude: true,
            timezone: true,
            currency: true,
            autoConfirmBookings: true,
            ratingAvg: true,
            reviewCount: true,
            images: {
              orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
              select: {
                id: true,
                url: true,
                altText: true,
                sortOrder: true,
                isCover: true,
              },
            },
          },
        },
      },
    });

    if (!business) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Business not found',
      });
    }

    return {
      ...business,
      ratingAvg: Number(business.ratingAvg),
      branches: business.branches.map((branch) => ({
        ...branch,
        latitude: toNumberOrNull(branch.latitude),
        longitude: toNumberOrNull(branch.longitude),
        ratingAvg: Number(branch.ratingAvg),
      })),
    };
  }

  async getPublicBranchDetail(branchId: string) {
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
      select: {
        id: true,
        name: true,
        slug: true,
        phone: true,
        addressLine: true,
        ward: true,
        district: true,
        city: true,
        latitude: true,
        longitude: true,
        timezone: true,
        currency: true,
        slotIntervalMinutes: true,
        defaultBufferMinutes: true,
        minAdvanceBookingMinutes: true,
        maxAdvanceBookingDays: true,
        cancellationDeadlineMinutes: true,
        autoConfirmBookings: true,
        ratingAvg: true,
        reviewCount: true,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            category: true,
            logoUrl: true,
          },
        },
        images: {
          orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
          select: {
            id: true,
            url: true,
            altText: true,
            sortOrder: true,
            isCover: true,
          },
        },
        operatingHours: {
          orderBy: { dayOfWeek: 'asc' },
          select: {
            dayOfWeek: true,
            openMinute: true,
            closeMinute: true,
            isClosed: true,
          },
        },
      },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const [services, staff] = await Promise.all([
      this.listPublicBranchServices(branchId),
      this.listPublicBranchStaff(branchId),
    ]);

    return {
      ...branch,
      latitude: toNumberOrNull(branch.latitude),
      longitude: toNumberOrNull(branch.longitude),
      ratingAvg: Number(branch.ratingAvg),
      services,
      staff,
    };
  }

  async listPublicBranchServices(branchId: string) {
    await this.assertPublicBranchExists(branchId);

    const branchServices = await this.prisma.branchService.findMany({
      where: {
        branchId,
        isAvailable: true,
        service: {
          isActive: true,
          deletedAt: null,
        },
      },
      orderBy: [
        { service: { category: { sortOrder: 'asc' } } },
        { service: { sortOrder: 'asc' } },
        { service: { name: 'asc' } },
      ],
      select: {
        priceOverrideAmount: true,
        durationOverrideMinutes: true,
        service: {
          select: {
            id: true,
            name: true,
            description: true,
            durationMinutes: true,
            bufferAfterMinutes: true,
            priceAmount: true,
            currency: true,
            sortOrder: true,
            category: {
              select: {
                id: true,
                name: true,
                sortOrder: true,
              },
            },
          },
        },
      },
    });

    return branchServices.map((bs) => {
      const effective = resolveEffectiveServicePricing({
        basePriceAmount: bs.service.priceAmount,
        baseDurationMinutes: bs.service.durationMinutes,
        branchPriceOverrideAmount: bs.priceOverrideAmount,
        branchDurationOverrideMinutes: bs.durationOverrideMinutes,
      });

      return {
        id: bs.service.id,
        name: bs.service.name,
        description: bs.service.description,
        currency: bs.service.currency,
        basePriceAmount: bs.service.priceAmount,
        baseDurationMinutes: bs.service.durationMinutes,
        effectivePriceAmount: effective.effectivePriceAmount,
        effectiveDurationMinutes: effective.effectiveDurationMinutes,
        bufferAfterMinutes: bs.service.bufferAfterMinutes,
        sortOrder: bs.service.sortOrder,
        category: bs.service.category,
      };
    });
  }

  async listPublicBranchStaff(branchId: string, serviceIdsRaw?: string) {
    await this.assertPublicBranchExists(branchId);

    let serviceIds: string[] = [];
    if (serviceIdsRaw && serviceIdsRaw.trim().length > 0) {
      serviceIds = Array.from(
        new Set(
          serviceIdsRaw
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean),
        ),
      );

      if (serviceIds.some((id) => !isUUID(id))) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Every serviceId in serviceIds must be a valid UUID',
        });
      }
    }

    const branchServicesMap = new Map<
      string,
      {
        priceOverrideAmount: number | null;
        durationOverrideMinutes: number | null;
      }
    >();

    if (serviceIds.length > 0) {
      const availableBranchServices = await this.prisma.branchService.findMany({
        where: {
          branchId,
          serviceId: { in: serviceIds },
          isAvailable: true,
          service: {
            isActive: true,
            deletedAt: null,
          },
        },
        select: {
          serviceId: true,
          priceOverrideAmount: true,
          durationOverrideMinutes: true,
        },
      });

      if (availableBranchServices.length !== serviceIds.length) {
        return [];
      }

      for (const bs of availableBranchServices) {
        branchServicesMap.set(bs.serviceId, {
          priceOverrideAmount: bs.priceOverrideAmount,
          durationOverrideMinutes: bs.durationOverrideMinutes,
        });
      }
    }

    const staffList = await this.prisma.staff.findMany({
      where: {
        branchId,
        deletedAt: null,
        isActive: true,
        isBookable: true,
        ...(serviceIds.length > 0
          ? {
              AND: serviceIds.map((serviceId) => ({
                staffServices: {
                  some: { serviceId },
                },
              })),
            }
          : {}),
      },
      orderBy: [{ displayName: 'asc' }],
      select: {
        id: true,
        displayName: true,
        title: true,
        bio: true,
        avatarUrl: true,
        ratingAvg: true,
        reviewCount: true,
        portfolioImages: {
          orderBy: { sortOrder: 'asc' },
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
          where:
            serviceIds.length > 0
              ? { serviceId: { in: serviceIds } }
              : undefined,
          select: {
            serviceId: true,
            priceOverrideAmount: true,
            durationOverrideMinutes: true,
            service: {
              select: {
                priceAmount: true,
                durationMinutes: true,
              },
            },
          },
        },
      },
    });

    return staffList.map((member) => {
      const portfolioImages = member.portfolioImages.map((img) => ({
        ...img,
        createdAt: img.createdAt.toISOString(),
      }));

      if (serviceIds.length === 0) {
        return {
          id: member.id,
          displayName: member.displayName,
          title: member.title,
          bio: member.bio,
          avatarUrl: member.avatarUrl,
          ratingAvg: Number(member.ratingAvg),
          reviewCount: member.reviewCount,
          portfolioImages,
        };
      }

      let estimatedTotalPriceAmount = 0;
      let estimatedTotalDurationMinutes = 0;

      for (const ss of member.staffServices) {
        const bs = branchServicesMap.get(ss.serviceId);
        const effective = resolveEffectiveServicePricing({
          basePriceAmount: ss.service.priceAmount,
          baseDurationMinutes: ss.service.durationMinutes,
          branchPriceOverrideAmount: bs?.priceOverrideAmount,
          branchDurationOverrideMinutes: bs?.durationOverrideMinutes,
          staffPriceOverrideAmount: ss.priceOverrideAmount,
          staffDurationOverrideMinutes: ss.durationOverrideMinutes,
        });
        estimatedTotalPriceAmount += effective.effectivePriceAmount;
        estimatedTotalDurationMinutes += effective.effectiveDurationMinutes;
      }

      return {
        id: member.id,
        displayName: member.displayName,
        title: member.title,
        bio: member.bio,
        avatarUrl: member.avatarUrl,
        ratingAvg: Number(member.ratingAvg),
        reviewCount: member.reviewCount,
        portfolioImages,
        estimatedTotalPriceAmount,
        estimatedTotalDurationMinutes,
      };
    });
  }

  // ============================================================================
  // Owner / Staff Management
  // ============================================================================

  async createBusiness(ownerId: string, dto: CreateBusinessDto) {
    const slug = dto.slug ?? slugifyText(dto.name);
    if (!slug) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Unable to derive a valid slug from business name',
      });
    }

    const existingSlug = await this.prisma.business.findFirst({
      where: { slug, deletedAt: null },
      select: { id: true },
    });

    if (existingSlug) {
      throw new ConflictException({
        code: 'BUSINESS_SLUG_EXISTS',
        message: 'A business with this slug already exists',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: {
          ownerId,
          name: dto.name,
          slug,
          category: dto.category,
          description: dto.description ?? null,
          logoUrl: dto.logoUrl ?? null,
          coverUrl: dto.coverUrl ?? null,
          phone: dto.phone ?? null,
          email: dto.email ?? null,
          status: BusinessStatus.ACTIVE,
        },
      });

      await tx.businessMember.create({
        data: {
          businessId: business.id,
          userId: ownerId,
          role: BusinessMemberRole.OWNER,
        },
      });

      return business;
    });
  }

  async listMyBusinesses(userId: string) {
    const memberships = await this.prisma.businessMember.findMany({
      where: {
        userId,
        isActive: true,
        business: {
          deletedAt: null,
        },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        role: true,
        branchId: true,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            category: true,
            status: true,
            logoUrl: true,
            coverUrl: true,
            createdAt: true,
            _count: {
              select: {
                branches: { where: { deletedAt: null } },
                services: { where: { deletedAt: null } },
                staff: { where: { deletedAt: null } },
              },
            },
          },
        },
      },
    });

    return memberships.map((m) => ({
      membershipId: m.id,
      role: m.role,
      branchId: m.branchId,
      business: m.business,
    }));
  }

  async updateBusiness(businessId: string, dto: UpdateBusinessDto) {
    if (dto.slug) {
      const slugConflict = await this.prisma.business.findFirst({
        where: {
          slug: dto.slug,
          deletedAt: null,
          NOT: { id: businessId },
        },
        select: { id: true },
      });

      if (slugConflict) {
        throw new ConflictException({
          code: 'BUSINESS_SLUG_EXISTS',
          message: 'A business with this slug already exists',
        });
      }
    }

    return this.prisma.business.update({
      where: { id: businessId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl } : {}),
        ...(dto.coverUrl !== undefined ? { coverUrl: dto.coverUrl } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
      },
    });
  }

  async createBranch(businessId: string, dto: CreateBranchDto) {
    const slug = dto.slug ?? slugifyText(dto.name);
    if (!slug) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Unable to derive a valid slug from branch name',
      });
    }

    const existingSlug = await this.prisma.branch.findFirst({
      where: { businessId, slug, deletedAt: null },
      select: { id: true },
    });

    if (existingSlug) {
      throw new ConflictException({
        code: 'BRANCH_SLUG_EXISTS',
        message: 'A branch with this slug already exists in this business',
      });
    }

    return this.prisma.branch.create({
      data: {
        businessId,
        name: dto.name,
        slug,
        phone: dto.phone ?? null,
        addressLine: dto.addressLine,
        ward: dto.ward ?? null,
        district: dto.district,
        city: dto.city,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        timezone: dto.timezone ?? 'Asia/Ho_Chi_Minh',
        currency: dto.currency ?? 'VND',
        slotIntervalMinutes: dto.slotIntervalMinutes ?? 15,
        defaultBufferMinutes: dto.defaultBufferMinutes ?? 0,
        minAdvanceBookingMinutes: dto.minAdvanceBookingMinutes ?? 30,
        maxAdvanceBookingDays: dto.maxAdvanceBookingDays ?? 30,
        cancellationDeadlineMinutes: dto.cancellationDeadlineMinutes ?? 120,
        autoConfirmBookings: dto.autoConfirmBookings ?? true,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateBranch(
    businessId: string,
    branchId: string,
    dto: UpdateBranchDto,
  ) {
    await this.assertBranchBelongsToBusiness(businessId, branchId);

    if (dto.slug) {
      const conflict = await this.prisma.branch.findFirst({
        where: {
          businessId,
          slug: dto.slug,
          deletedAt: null,
          NOT: { id: branchId },
        },
        select: { id: true },
      });

      if (conflict) {
        throw new ConflictException({
          code: 'BRANCH_SLUG_EXISTS',
          message: 'A branch with this slug already exists in this business',
        });
      }
    }

    return this.prisma.branch.update({
      where: { id: branchId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.addressLine !== undefined
          ? { addressLine: dto.addressLine }
          : {}),
        ...(dto.ward !== undefined ? { ward: dto.ward } : {}),
        ...(dto.district !== undefined ? { district: dto.district } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
        ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
        ...(dto.timezone !== undefined ? { timezone: dto.timezone } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.slotIntervalMinutes !== undefined
          ? { slotIntervalMinutes: dto.slotIntervalMinutes }
          : {}),
        ...(dto.defaultBufferMinutes !== undefined
          ? { defaultBufferMinutes: dto.defaultBufferMinutes }
          : {}),
        ...(dto.minAdvanceBookingMinutes !== undefined
          ? { minAdvanceBookingMinutes: dto.minAdvanceBookingMinutes }
          : {}),
        ...(dto.maxAdvanceBookingDays !== undefined
          ? { maxAdvanceBookingDays: dto.maxAdvanceBookingDays }
          : {}),
        ...(dto.cancellationDeadlineMinutes !== undefined
          ? { cancellationDeadlineMinutes: dto.cancellationDeadlineMinutes }
          : {}),
        ...(dto.autoConfirmBookings !== undefined
          ? { autoConfirmBookings: dto.autoConfirmBookings }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deleteBranch(businessId: string, branchId: string): Promise<void> {
    await this.assertBranchBelongsToBusiness(businessId, branchId);

    const activeBookingCount = await this.prisma.booking.count({
      where: {
        branchId,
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
        code: 'BRANCH_HAS_ACTIVE_BOOKINGS',
        message: 'Cannot delete branch while active upcoming bookings exist',
      });
    }

    await this.prisma.branch.update({
      where: { id: branchId },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
    });
  }

  async addBranchImage(
    businessId: string,
    branchId: string,
    dto: CreateBranchImageDto,
  ) {
    await this.assertBranchBelongsToBusiness(businessId, branchId);

    return this.prisma.$transaction(async (tx) => {
      if (dto.isCover) {
        await tx.branchImage.updateMany({
          where: { branchId, isCover: true },
          data: { isCover: false },
        });
      }

      return tx.branchImage.create({
        data: {
          branchId,
          url: dto.url,
          altText: dto.altText ?? null,
          sortOrder: dto.sortOrder ?? 0,
          isCover: dto.isCover ?? false,
        },
      });
    });
  }

  async deleteBranchImage(
    businessId: string,
    branchId: string,
    imageId: string,
  ): Promise<void> {
    await this.assertBranchBelongsToBusiness(businessId, branchId);

    const existing = await this.prisma.branchImage.findFirst({
      where: { id: imageId, branchId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch image not found',
      });
    }

    await this.prisma.branchImage.delete({ where: { id: imageId } });
  }

  // ============================================================================
  // Business Members (Tenant RBAC Management)
  // ============================================================================

  async listMembers(businessId: string) {
    return this.prisma.businessMember.findMany({
      where: { businessId, isActive: true },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        role: true,
        branchId: true,
        isActive: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            avatarUrl: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async addMember(businessId: string, dto: AddBusinessMemberDto) {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email, deletedAt: null, isActive: true },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'No active user account found with this email',
      });
    }

    if (dto.branchId) {
      await this.assertBranchBelongsToBusiness(businessId, dto.branchId);
    }

    const existing = await this.prisma.businessMember.findUnique({
      where: {
        businessId_userId: {
          businessId,
          userId: user.id,
        },
      },
      select: { id: true, isActive: true },
    });

    if (existing && existing.isActive) {
      throw new ConflictException({
        code: 'MEMBER_ALREADY_EXISTS',
        message: 'This user is already a member of this business',
      });
    }

    const select = {
      id: true,
      role: true,
      branchId: true,
      isActive: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          avatarUrl: true,
        },
      },
    } as const;

    if (existing) {
      return this.prisma.businessMember.update({
        where: { id: existing.id },
        data: {
          role: dto.role,
          branchId: dto.branchId ?? null,
          isActive: true,
        },
        select,
      });
    }

    return this.prisma.businessMember.create({
      data: {
        businessId,
        userId: user.id,
        role: dto.role,
        branchId: dto.branchId ?? null,
      },
      select,
    });
  }

  async removeMember(businessId: string, memberId: string): Promise<void> {
    const member = await this.prisma.businessMember.findFirst({
      where: { id: memberId, businessId, isActive: true },
      select: { id: true, role: true },
    });

    if (!member) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Business member not found',
      });
    }

    if (member.role === BusinessMemberRole.OWNER) {
      const activeOwners = await this.prisma.businessMember.count({
        where: {
          businessId,
          role: BusinessMemberRole.OWNER,
          isActive: true,
        },
      });

      if (activeOwners <= 1) {
        throw new BadRequestException({
          code: 'CANNOT_REMOVE_LAST_OWNER',
          message: 'Cannot remove the last active owner of a business',
        });
      }
    }

    await this.prisma.businessMember.update({
      where: { id: member.id },
      data: { isActive: false },
    });
  }

  // ============================================================================
  // Admin Operations
  // ============================================================================

  async adminUpdateBusinessStatus(
    businessId: string,
    dto: UpdateBusinessStatusDto,
  ) {
    const existing = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Business not found',
      });
    }

    return this.prisma.business.update({
      where: { id: businessId },
      data: { status: dto.status },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        updatedAt: true,
      },
    });
  }

  async adminListBusinesses(params?: { search?: string; status?: string }) {
    const validStatuses = new Set<string>(Object.values(BusinessStatus));
    const statusFilter =
      params?.status && validStatuses.has(params.status)
        ? (params.status as BusinessStatus)
        : undefined;
    const search = params?.search?.trim();

    const rows = await this.prisma.business.findMany({
      where: {
        deletedAt: null,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { slug: { contains: search, mode: 'insensitive' } },
                { owner: { fullName: { contains: search, mode: 'insensitive' } } },
                { owner: { email: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        status: true,
        phone: true,
        ratingAvg: true,
        reviewCount: true,
        createdAt: true,
        owner: { select: { id: true, fullName: true, email: true } },
        _count: {
          select: {
            branches: { where: { deletedAt: null } },
            bookings: { where: { deletedAt: null } },
            staff: { where: { deletedAt: null } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      category: row.category,
      status: row.status,
      phone: row.phone,
      ratingAvg: Number(row.ratingAvg),
      reviewCount: row.reviewCount,
      owner: row.owner,
      branchesCount: row._count.branches,
      bookingsCount: row._count.bookings,
      staffCount: row._count.staff,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  // ============================================================================
  // Shared Validation Helpers
  // ============================================================================

  async assertBranchBelongsToBusiness(
    businessId: string,
    branchId: string,
  ): Promise<void> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        businessId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found in this business',
      });
    }
  }

  private async assertPublicBranchExists(branchId: string): Promise<void> {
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
  }
}
