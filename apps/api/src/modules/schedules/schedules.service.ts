import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BookingStatus,
  BusinessMemberRole,
  BusinessStatus,
} from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import type {
  AuthenticatedUser,
  RequestBusinessMembership,
} from '../auth/types/authenticated-user.type';
import { BusinessesService } from '../businesses/businesses.service';
import { StaffService } from '../staff/staff.service';
import { CreateTimeRangeDto } from './dto/create-time-range.dto';
import { UpsertOperatingHoursDto } from './dto/upsert-operating-hours.dto';
import { UpsertStaffSchedulesDto } from './dto/upsert-staff-schedules.dto';
import { hhmmToMinutes, minutesToHHMM } from './utils/timezone.helper';

@Injectable()
export class SchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
    private readonly staffService: StaffService,
  ) {}

  // ============================================================================
  // Branch Operating Hours & Closures
  // ============================================================================

  async getPublicOperatingHours(branchId: string) {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        deletedAt: null,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: { id: true, timezone: true },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const hours = await this.prisma.branchOperatingHour.findMany({
      where: { branchId },
      orderBy: { dayOfWeek: 'asc' },
    });

    return {
      branchId: branch.id,
      timezone: branch.timezone,
      operatingHours: hours.map((h) => ({
        dayOfWeek: h.dayOfWeek,
        isClosed: h.isClosed,
        openMinute: h.openMinute,
        closeMinute: h.closeMinute,
        openTime: h.openMinute !== null ? minutesToHHMM(h.openMinute) : null,
        closeTime: h.closeMinute !== null ? minutesToHHMM(h.closeMinute) : null,
      })),
    };
  }

  async upsertOperatingHours(
    businessId: string,
    branchId: string,
    dto: UpsertOperatingHoursDto,
  ) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );

    const seenDays = new Set<number>();
    const parsed = dto.items.map((item) => {
      if (seenDays.has(item.dayOfWeek)) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: `Duplicate dayOfWeek ${item.dayOfWeek}`,
        });
      }
      seenDays.add(item.dayOfWeek);

      if (item.isClosed) {
        return {
          dayOfWeek: item.dayOfWeek,
          isClosed: true,
          openMinute: null,
          closeMinute: null,
        };
      }

      if (!item.openTime || !item.closeTime) {
        throw new BadRequestException({
          code: 'INVALID_TIME_RANGE',
          message: `openTime and closeTime are required for open day ${item.dayOfWeek}`,
        });
      }

      const openMinute = hhmmToMinutes(item.openTime);
      const closeMinute = hhmmToMinutes(item.closeTime);

      if (openMinute >= closeMinute) {
        throw new BadRequestException({
          code: 'INVALID_TIME_RANGE',
          message: `openTime must be strictly earlier than closeTime for day ${item.dayOfWeek}`,
        });
      }

      return {
        dayOfWeek: item.dayOfWeek,
        isClosed: false,
        openMinute,
        closeMinute,
      };
    });

    await this.prisma.$transaction(async (tx) => {
      for (const row of parsed) {
        await tx.branchOperatingHour.upsert({
          where: {
            branchId_dayOfWeek: { branchId, dayOfWeek: row.dayOfWeek },
          },
          create: {
            branchId,
            ...row,
          },
          update: row,
        });
      }
    });

    const hours = await this.prisma.branchOperatingHour.findMany({
      where: { branchId },
      orderBy: { dayOfWeek: 'asc' },
    });

    return hours.map((h) => ({
      dayOfWeek: h.dayOfWeek,
      isClosed: h.isClosed,
      openMinute: h.openMinute,
      closeMinute: h.closeMinute,
      openTime: h.openMinute !== null ? minutesToHHMM(h.openMinute) : null,
      closeTime: h.closeMinute !== null ? minutesToHHMM(h.closeMinute) : null,
    }));
  }

  async listBranchClosures(businessId: string, branchId: string) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );

    return this.prisma.branchClosure.findMany({
      where: { branchId },
      orderBy: { startAt: 'asc' },
    });
  }

  async createBranchClosure(
    businessId: string,
    branchId: string,
    dto: CreateTimeRangeDto,
  ) {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );

    const { startAt, endAt } = this.parseDateRange(dto);

    return this.prisma.branchClosure.create({
      data: {
        branchId,
        startAt,
        endAt,
        reason: dto.reason ?? null,
      },
    });
  }

  async deleteBranchClosure(
    businessId: string,
    branchId: string,
    closureId: string,
  ): Promise<void> {
    await this.businessesService.assertBranchBelongsToBusiness(
      businessId,
      branchId,
    );

    const existing = await this.prisma.branchClosure.findFirst({
      where: { id: closureId, branchId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch closure not found',
      });
    }

    await this.prisma.branchClosure.delete({ where: { id: closureId } });
  }

  // ============================================================================
  // Staff Weekly Schedules & Time Offs
  // ============================================================================

  async listStaffSchedules(businessId: string, staffId: string) {
    await this.staffService.assertStaffBelongsToBusiness(businessId, staffId);

    const schedules = await this.prisma.staffSchedule.findMany({
      where: { staffId },
      orderBy: { dayOfWeek: 'asc' },
    });

    return schedules.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      isWorking: s.isWorking,
      startMinute: s.startMinute,
      endMinute: s.endMinute,
      breakStartMinute: s.breakStartMinute,
      breakEndMinute: s.breakEndMinute,
      startTime: s.startMinute !== null ? minutesToHHMM(s.startMinute) : null,
      endTime: s.endMinute !== null ? minutesToHHMM(s.endMinute) : null,
      breakStartTime:
        s.breakStartMinute !== null ? minutesToHHMM(s.breakStartMinute) : null,
      breakEndTime:
        s.breakEndMinute !== null ? minutesToHHMM(s.breakEndMinute) : null,
    }));
  }

  async upsertStaffSchedules(
    businessId: string,
    staffId: string,
    dto: UpsertStaffSchedulesDto,
  ) {
    await this.staffService.assertStaffBelongsToBusiness(businessId, staffId);

    const seenDays = new Set<number>();
    const parsed = dto.items.map((item) => {
      if (seenDays.has(item.dayOfWeek)) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: `Duplicate dayOfWeek ${item.dayOfWeek}`,
        });
      }
      seenDays.add(item.dayOfWeek);

      if (!item.isWorking) {
        return {
          dayOfWeek: item.dayOfWeek,
          isWorking: false,
          startMinute: null,
          endMinute: null,
          breakStartMinute: null,
          breakEndMinute: null,
        };
      }

      if (!item.startTime || !item.endTime) {
        throw new BadRequestException({
          code: 'INVALID_TIME_RANGE',
          message: `startTime and endTime are required for working day ${item.dayOfWeek}`,
        });
      }

      const startMinute = hhmmToMinutes(item.startTime);
      const endMinute = hhmmToMinutes(item.endTime);

      if (startMinute >= endMinute) {
        throw new BadRequestException({
          code: 'INVALID_TIME_RANGE',
          message: `startTime must be strictly earlier than endTime for day ${item.dayOfWeek}`,
        });
      }

      let breakStartMinute: number | null = null;
      let breakEndMinute: number | null = null;

      if (item.breakStartTime || item.breakEndTime) {
        if (!item.breakStartTime || !item.breakEndTime) {
          throw new BadRequestException({
            code: 'INVALID_TIME_RANGE',
            message: `Both breakStartTime and breakEndTime must be provided together`,
          });
        }
        breakStartMinute = hhmmToMinutes(item.breakStartTime);
        breakEndMinute = hhmmToMinutes(item.breakEndTime);

        if (
          !(
            startMinute < breakStartMinute &&
            breakStartMinute < breakEndMinute &&
            breakEndMinute < endMinute
          )
        ) {
          throw new BadRequestException({
            code: 'INVALID_TIME_RANGE',
            message: `Break interval must fall strictly within working shift for day ${item.dayOfWeek}`,
          });
        }
      }

      return {
        dayOfWeek: item.dayOfWeek,
        isWorking: true,
        startMinute,
        endMinute,
        breakStartMinute,
        breakEndMinute,
      };
    });

    await this.prisma.$transaction(async (tx) => {
      for (const row of parsed) {
        await tx.staffSchedule.upsert({
          where: {
            staffId_dayOfWeek: { staffId, dayOfWeek: row.dayOfWeek },
          },
          create: { staffId, ...row },
          update: row,
        });
      }
    });

    return this.listStaffSchedules(businessId, staffId);
  }

  async listStaffTimeOffs(businessId: string, staffId: string) {
    await this.staffService.assertStaffBelongsToBusiness(businessId, staffId);

    return this.prisma.staffTimeOff.findMany({
      where: { staffId },
      orderBy: { startAt: 'asc' },
    });
  }

  async createStaffTimeOff(
    businessId: string,
    staffId: string,
    dto: CreateTimeRangeDto,
    actor: AuthenticatedUser,
    membership?: RequestBusinessMembership,
  ) {
    await this.assertCanManageStaffTimeOff(
      businessId,
      staffId,
      actor,
      membership,
    );

    const { startAt, endAt } = this.parseDateRange(dto);

    // Prevent creating time-off on top of already active bookings
    const overlappingBooking = await this.prisma.booking.findFirst({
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
        startAt: { lt: endAt },
        occupiedEndAt: { gt: startAt },
      },
      select: { id: true, bookingCode: true },
    });

    if (overlappingBooking) {
      throw new ConflictException({
        code: 'TIME_OFF_OVERLAPS_BOOKING',
        message: `Time off overlaps existing active booking ${overlappingBooking.bookingCode}`,
      });
    }

    return this.prisma.staffTimeOff.create({
      data: {
        staffId,
        startAt,
        endAt,
        reason: dto.reason ?? null,
      },
    });
  }

  async deleteStaffTimeOff(
    businessId: string,
    staffId: string,
    timeOffId: string,
    actor: AuthenticatedUser,
    membership?: RequestBusinessMembership,
  ): Promise<void> {
    await this.assertCanManageStaffTimeOff(
      businessId,
      staffId,
      actor,
      membership,
    );

    const existing = await this.prisma.staffTimeOff.findFirst({
      where: { id: timeOffId, staffId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Staff time off not found',
      });
    }

    await this.prisma.staffTimeOff.delete({ where: { id: timeOffId } });
  }

  private parseDateRange(dto: CreateTimeRangeDto): {
    startAt: Date;
    endAt: Date;
  } {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);

    if (
      Number.isNaN(startAt.getTime()) ||
      Number.isNaN(endAt.getTime()) ||
      startAt >= endAt
    ) {
      throw new BadRequestException({
        code: 'INVALID_TIME_RANGE',
        message: 'startAt must be strictly earlier than endAt',
      });
    }

    return { startAt, endAt };
  }

  private async assertCanManageStaffTimeOff(
    businessId: string,
    staffId: string,
    actor: AuthenticatedUser,
    membership?: RequestBusinessMembership,
  ): Promise<void> {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, businessId, deletedAt: null },
      select: { id: true, userId: true },
    });

    if (!staff) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Staff member not found in this business',
      });
    }

    if (
      membership?.role === BusinessMemberRole.STAFF &&
      staff.userId !== actor.id
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Staff members can only manage their own time offs',
      });
    }
  }
}
