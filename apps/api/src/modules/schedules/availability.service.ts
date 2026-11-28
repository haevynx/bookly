import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { BookingStatus, BusinessStatus } from '@bookly/shared-types';
import { isUUID } from 'class-validator';
import { resolveEffectiveServicePricing } from '../../common/utils/service-pricing.helper';
import { PrismaService } from '../../database/prisma.service';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import {
  generateCandidateSlots,
  intersectIntervals,
  subtractIntervals,
  type TimeInterval,
} from './utils/interval.helper';
import {
  getDayOfWeekForLocalDate,
  getLocalDateParts,
  localDateMinuteToUtc,
} from './utils/timezone.helper';

export const MAX_SERVICES_PER_BOOKING = 5;

const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
];

export interface ResolvedBranchServiceItem {
  serviceId: string;
  serviceName: string;
  basePriceAmount: number;
  baseDurationMinutes: number;
  bufferAfterMinutes: number | null;
  branchPriceOverrideAmount: number | null;
  branchDurationOverrideMinutes: number | null;
}

export interface StaffDayAvailability {
  staffId: string;
  totalDurationMinutes: number;
  totalPriceAmount: number;
  bufferAfterMinutes: number;
  itemSnapshots: Array<{
    serviceId: string;
    serviceName: string;
    durationMinutes: number;
    unitPrice: number;
  }>;
  workingFreeIntervals: TimeInterval[]; // Free after schedule + break + closures + time-offs (before existing bookings)
  bookableFreeIntervals: TimeInterval[]; // Free after subtracting existing active bookings too
}

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async getBranchAvailability(branchId: string, query: AvailabilityQueryDto) {
    const serviceIds = this.parseServiceIds(query.serviceIds);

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
        timezone: true,
        currency: true,
        slotIntervalMinutes: true,
        defaultBufferMinutes: true,
        minAdvanceBookingMinutes: true,
        maxAdvanceBookingDays: true,
      },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const resolvedServices = await this.resolveBranchServicesOrThrow(
      this.prisma,
      branch.id,
      branch.businessId,
      serviceIds,
    );

    const bufferAfterMinutes = this.computeBookingBuffer(
      resolvedServices,
      branch.defaultBufferMinutes,
    );

    const now = new Date();
    const dayStartUtc = localDateMinuteToUtc(query.date, 0, branch.timezone);
    const dayEndUtc = localDateMinuteToUtc(query.date, 1440, branch.timezone);

    const maxAllowedMs =
      now.getTime() + branch.maxAdvanceBookingDays * 24 * 60 * 60 * 1000;
    const minAdvanceCutoffMs =
      now.getTime() + branch.minAdvanceBookingMinutes * 60_000;

    // Default summary based on branch-level pricing
    const branchTotalDuration = resolvedServices.reduce(
      (sum, svc) =>
        sum +
        resolveEffectiveServicePricing({
          basePriceAmount: svc.basePriceAmount,
          baseDurationMinutes: svc.baseDurationMinutes,
          branchPriceOverrideAmount: svc.branchPriceOverrideAmount,
          branchDurationOverrideMinutes: svc.branchDurationOverrideMinutes,
        }).effectiveDurationMinutes,
      0,
    );

    const branchTotalPrice = resolvedServices.reduce(
      (sum, svc) =>
        sum +
        resolveEffectiveServicePricing({
          basePriceAmount: svc.basePriceAmount,
          baseDurationMinutes: svc.baseDurationMinutes,
          branchPriceOverrideAmount: svc.branchPriceOverrideAmount,
          branchDurationOverrideMinutes: svc.branchDurationOverrideMinutes,
        }).effectivePriceAmount,
      0,
    );

    if (dayStartUtc.getTime() > maxAllowedMs || dayEndUtc.getTime() <= minAdvanceCutoffMs) {
      return {
        branchId: branch.id,
        date: query.date,
        timezone: branch.timezone,
        slotIntervalMinutes: branch.slotIntervalMinutes,
        totalDurationMinutes: branchTotalDuration,
        bufferAfterMinutes,
        totalPriceAmount: branchTotalPrice,
        currency: branch.currency,
        slots: [],
      };
    }

    const staffCandidates = await this.computeCandidateStaffAvailability(
      this.prisma,
      {
        branch,
        dateStr: query.date,
        resolvedServices,
        bufferAfterMinutes,
        staffId: query.staffId,
        now,
      },
    );

    if (staffCandidates.length === 0) {
      return {
        branchId: branch.id,
        date: query.date,
        timezone: branch.timezone,
        slotIntervalMinutes: branch.slotIntervalMinutes,
        totalDurationMinutes: branchTotalDuration,
        bufferAfterMinutes,
        totalPriceAmount: branchTotalPrice,
        currency: branch.currency,
        slots: [],
      };
    }

    // Union slots across candidate staff keyed by startMs
    const slotMap = new Map<
      number,
      {
        startMs: number;
        endMs: number;
        availableStaffCount: number;
      }
    >();

    for (const staffAvail of staffCandidates) {
      const slots = generateCandidateSlots(staffAvail.bookableFreeIntervals, {
        dayAnchorUtcMs: dayStartUtc.getTime(),
        slotIntervalMinutes: branch.slotIntervalMinutes,
        totalDurationMinutes: staffAvail.totalDurationMinutes,
        bufferAfterMinutes,
      });

      for (const slot of slots) {
        if (slot.startMs > maxAllowedMs) {
          continue;
        }
        const existing = slotMap.get(slot.startMs);
        if (existing) {
          existing.availableStaffCount += 1;
        } else {
          slotMap.set(slot.startMs, {
            startMs: slot.startMs,
            endMs: slot.endMs,
            availableStaffCount: 1,
          });
        }
      }
    }

    const sortedSlots = Array.from(slotMap.values())
      .sort((a, b) => a.startMs - b.startMs)
      .map((slot) => {
        const startDate = new Date(slot.startMs);
        const endDate = new Date(slot.endMs);
        return {
          startAt: startDate.toISOString(),
          endAt: endDate.toISOString(),
          localStartTime: getLocalDateParts(startDate, branch.timezone).hhmm,
          localEndTime: getLocalDateParts(endDate, branch.timezone).hhmm,
          availableStaffCount: slot.availableStaffCount,
        };
      });

    const summaryDuration =
      query.staffId && staffCandidates.length === 1
        ? staffCandidates[0].totalDurationMinutes
        : branchTotalDuration;
    const summaryPrice =
      query.staffId && staffCandidates.length === 1
        ? staffCandidates[0].totalPriceAmount
        : branchTotalPrice;

    return {
      branchId: branch.id,
      date: query.date,
      timezone: branch.timezone,
      slotIntervalMinutes: branch.slotIntervalMinutes,
      totalDurationMinutes: summaryDuration,
      bufferAfterMinutes,
      totalPriceAmount: summaryPrice,
      currency: branch.currency,
      slots: sortedSlots,
    };
  }

  /**
   * Reusable helper shared with BookingsService (inside interactive transactions!)
   * so Availability preview and Booking creation enforce the EXACT SAME rules.
   */
  async resolveBranchServicesOrThrow(
    db: PrismaService | Prisma.TransactionClient,
    branchId: string,
    businessId: string,
    serviceIds: string[],
  ): Promise<ResolvedBranchServiceItem[]> {
    const branchServices = await db.branchService.findMany({
      where: {
        branchId,
        serviceId: { in: serviceIds },
        isAvailable: true,
        service: {
          businessId,
          isActive: true,
          deletedAt: null,
        },
      },
      select: {
        serviceId: true,
        priceOverrideAmount: true,
        durationOverrideMinutes: true,
        service: {
          select: {
            id: true,
            name: true,
            priceAmount: true,
            durationMinutes: true,
            bufferAfterMinutes: true,
          },
        },
      },
    });

    if (branchServices.length !== serviceIds.length) {
      // Distinguish between nonexistent services vs disabled at branch
      const existingBusinessServices = await db.service.count({
        where: {
          id: { in: serviceIds },
          businessId,
          isActive: true,
          deletedAt: null,
        },
      });

      if (existingBusinessServices !== serviceIds.length) {
        throw new NotFoundException({
          code: 'RESOURCE_NOT_FOUND',
          message: 'One or more requested services were not found',
        });
      }

      throw new UnprocessableEntityException({
        code: 'SERVICE_UNAVAILABLE_AT_BRANCH',
        message: 'One or more selected services are not available at this branch',
      });
    }

    const byId = new Map(branchServices.map((bs) => [bs.serviceId, bs]));

    // Preserve customer's requested service order
    return serviceIds.map((id) => {
      const bs = byId.get(id)!;
      return {
        serviceId: bs.serviceId,
        serviceName: bs.service.name,
        basePriceAmount: bs.service.priceAmount,
        baseDurationMinutes: bs.service.durationMinutes,
        bufferAfterMinutes: bs.service.bufferAfterMinutes,
        branchPriceOverrideAmount: bs.priceOverrideAmount,
        branchDurationOverrideMinutes: bs.durationOverrideMinutes,
      };
    });
  }

  computeBookingBuffer(
    services: ResolvedBranchServiceItem[],
    branchDefaultBufferMinutes: number,
  ): number {
    const explicitBuffers = services
      .map((s) => s.bufferAfterMinutes)
      .filter((v): v is number => v !== null && v !== undefined);

    if (explicitBuffers.length > 0) {
      return Math.max(...explicitBuffers);
    }

    return branchDefaultBufferMinutes;
  }

  async computeCandidateStaffAvailability(
    db: PrismaService | Prisma.TransactionClient,
    params: {
      branch: {
        id: string;
        timezone: string;
        minAdvanceBookingMinutes: number;
      };
      dateStr: string;
      resolvedServices: ResolvedBranchServiceItem[];
      bufferAfterMinutes: number;
      staffId?: string;
      excludeBookingId?: string;
      now: Date;
    },
  ): Promise<StaffDayAvailability[]> {
    const {
      branch,
      dateStr,
      resolvedServices,
      bufferAfterMinutes,
      staffId,
      excludeBookingId,
      now,
    } = params;
    const serviceIds = resolvedServices.map((s) => s.serviceId);
    const dayOfWeek = getDayOfWeekForLocalDate(dateStr, branch.timezone);

    // 1. Check branch operating hours for that weekday
    const operatingHour = await db.branchOperatingHour.findUnique({
      where: {
        branchId_dayOfWeek: { branchId: branch.id, dayOfWeek },
      },
    });

    if (
      !operatingHour ||
      operatingHour.isClosed ||
      operatingHour.openMinute === null ||
      operatingHour.closeMinute === null
    ) {
      return [];
    }

    const dayStartUtc = localDateMinuteToUtc(dateStr, 0, branch.timezone);
    const dayEndUtc = localDateMinuteToUtc(dateStr, 1440, branch.timezone);
    const branchOpenInterval: TimeInterval = {
      startMs: localDateMinuteToUtc(
        dateStr,
        operatingHour.openMinute,
        branch.timezone,
      ).getTime(),
      endMs: localDateMinuteToUtc(
        dateStr,
        operatingHour.closeMinute,
        branch.timezone,
      ).getTime(),
    };

    // 2. Fetch qualified candidate staff
    const staffRows = await db.staff.findMany({
      where: {
        branchId: branch.id,
        deletedAt: null,
        isActive: true,
        isBookable: true,
        ...(staffId ? { id: staffId } : {}),
        AND: serviceIds.map((svcId) => ({
          staffServices: {
            some: { serviceId: svcId },
          },
        })),
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        staffServices: {
          where: { serviceId: { in: serviceIds } },
          select: {
            serviceId: true,
            durationOverrideMinutes: true,
            priceOverrideAmount: true,
          },
        },
        schedules: {
          where: { dayOfWeek },
          take: 1,
        },
        timeOffs: {
          where: {
            startAt: { lt: dayEndUtc },
            endAt: { gt: dayStartUtc },
          },
          select: { startAt: true, endAt: true },
        },
        bookings: {
          where: {
            deletedAt: null,
            status: { in: ACTIVE_BOOKING_STATUSES },
            startAt: { lt: dayEndUtc },
            occupiedEndAt: { gt: dayStartUtc },
            ...(excludeBookingId ? { NOT: { id: excludeBookingId } } : {}),
          },
          select: { startAt: true, occupiedEndAt: true },
        },
      },
    });

    if (staffRows.length === 0) {
      return [];
    }

    // 3. Fetch branch closures intersecting this local day
    const closures = await db.branchClosure.findMany({
      where: {
        branchId: branch.id,
        startAt: { lt: dayEndUtc },
        endAt: { gt: dayStartUtc },
      },
      select: { startAt: true, endAt: true },
    });

    const closureIntervals: TimeInterval[] = closures.map((c) => ({
      startMs: c.startAt.getTime(),
      endMs: c.endAt.getTime(),
    }));

    const minAdvanceCutoffMs =
      now.getTime() + branch.minAdvanceBookingMinutes * 60_000;
    const pastInterval: TimeInterval = {
      startMs: Number.NEGATIVE_INFINITY,
      endMs: minAdvanceCutoffMs,
    };

    const results: StaffDayAvailability[] = [];

    for (const staff of staffRows) {
      const shift = staff.schedules[0];
      if (
        !shift ||
        !shift.isWorking ||
        shift.startMinute === null ||
        shift.endMinute === null
      ) {
        continue;
      }

      const staffShiftInterval: TimeInterval = {
        startMs: localDateMinuteToUtc(
          dateStr,
          shift.startMinute,
          branch.timezone,
        ).getTime(),
        endMs: localDateMinuteToUtc(
          dateStr,
          shift.endMinute,
          branch.timezone,
        ).getTime(),
      };

      const base = intersectIntervals(branchOpenInterval, staffShiftInterval);
      if (!base) {
        continue;
      }

      const scheduleBlocked: TimeInterval[] = [...closureIntervals, pastInterval];

      if (shift.breakStartMinute !== null && shift.breakEndMinute !== null) {
        scheduleBlocked.push({
          startMs: localDateMinuteToUtc(
            dateStr,
            shift.breakStartMinute,
            branch.timezone,
          ).getTime(),
          endMs: localDateMinuteToUtc(
            dateStr,
            shift.breakEndMinute,
            branch.timezone,
          ).getTime(),
        });
      }

      for (const timeOff of staff.timeOffs) {
        scheduleBlocked.push({
          startMs: timeOff.startAt.getTime(),
          endMs: timeOff.endAt.getTime(),
        });
      }

      const workingFreeIntervals = subtractIntervals([base], scheduleBlocked);

      const bookingBlocked: TimeInterval[] = staff.bookings.map((b) => ({
        startMs: b.startAt.getTime(),
        endMs: b.occupiedEndAt.getTime(),
      }));

      const bookableFreeIntervals = subtractIntervals(
        workingFreeIntervals,
        bookingBlocked,
      );

      // Compute 3-tier price & duration for this staff member
      const staffServiceMap = new Map(
        staff.staffServices.map((ss) => [ss.serviceId, ss]),
      );

      let totalDurationMinutes = 0;
      let totalPriceAmount = 0;
      const itemSnapshots = resolvedServices.map((svc) => {
        const ss = staffServiceMap.get(svc.serviceId);
        const effective = resolveEffectiveServicePricing({
          basePriceAmount: svc.basePriceAmount,
          baseDurationMinutes: svc.baseDurationMinutes,
          branchPriceOverrideAmount: svc.branchPriceOverrideAmount,
          branchDurationOverrideMinutes: svc.branchDurationOverrideMinutes,
          staffPriceOverrideAmount: ss?.priceOverrideAmount,
          staffDurationOverrideMinutes: ss?.durationOverrideMinutes,
        });
        totalDurationMinutes += effective.effectiveDurationMinutes;
        totalPriceAmount += effective.effectivePriceAmount;
        return {
          serviceId: svc.serviceId,
          serviceName: svc.serviceName,
          durationMinutes: effective.effectiveDurationMinutes,
          unitPrice: effective.effectivePriceAmount,
        };
      });

      results.push({
        staffId: staff.id,
        totalDurationMinutes,
        totalPriceAmount,
        bufferAfterMinutes,
        itemSnapshots,
        workingFreeIntervals,
        bookableFreeIntervals,
      });
    }

    return results;
  }

  private parseServiceIds(raw: string): string[] {
    const ids = Array.from(
      new Set(
        raw
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    );

    if (ids.length === 0 || ids.length > MAX_SERVICES_PER_BOOKING) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: `serviceIds must contain between 1 and ${MAX_SERVICES_PER_BOOKING} service UUIDs`,
      });
    }

    if (ids.some((id) => !isUUID(id))) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Every serviceId must be a valid UUID',
      });
    }

    return ids;
  }
}
