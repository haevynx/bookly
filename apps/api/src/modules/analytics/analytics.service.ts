import { BadRequestException, Injectable } from '@nestjs/common';
import {
  BookingStatus,
  type BusinessAnalyticsOverview,
  PaymentStatus,
} from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';
import { AnalyticsOverviewQueryDto } from './dto/analytics-overview-query.dto';

function formatYmd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toVnDateParts(date: Date): {
  ymd: string;
  label: string;
  hour: number;
  dayOfWeek: number;
} {
  // Vietnam timezone UTC+7 (no DST)
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return {
    ymd: `${y}-${m}-${d}`,
    label: `${d}/${m}`,
    hour: vn.getUTCHours(),
    dayOfWeek: vn.getUTCDay(),
  };
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessesService: BusinessesService,
  ) {}

  async getBusinessOverview(
    businessId: string,
    query: AnalyticsOverviewQueryDto,
  ): Promise<BusinessAnalyticsOverview> {
    if (query.branchId) {
      await this.businessesService.assertBranchBelongsToBusiness(
        businessId,
        query.branchId,
      );
    }

    const now = new Date();
    const defaultFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const defaultTo = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const fromStr = query.from ?? formatYmd(defaultFrom);
    const toStr = query.to ?? formatYmd(defaultTo);

    const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
    const toDate = new Date(`${toStr}T23:59:59.999Z`);

    if (fromDate > toDate) {
      throw new BadRequestException({
        code: 'INVALID_TIME_RANGE',
        message: 'from date must be earlier than or equal to to date',
      });
    }

    const bookingWhere = {
      businessId,
      deletedAt: null,
      ...(query.branchId ? { branchId: query.branchId } : {}),
      startAt: { gte: fromDate, lte: toDate },
    };

    const [
      statusGroups,
      paidAgg,
      topServiceGroups,
      staffRows,
      staffBookingGroups,
      rawBookings,
    ] = await Promise.all([
        this.prisma.booking.groupBy({
          by: ['status'],
          where: bookingWhere,
          _count: { _all: true },
          _sum: { totalPriceAmount: true },
        }),
        this.prisma.booking.aggregate({
          where: {
            ...bookingWhere,
            paymentStatus: PaymentStatus.PAID,
          },
          _sum: { totalPriceAmount: true },
        }),
        this.prisma.bookingItem.groupBy({
          by: ['serviceId', 'serviceNameSnapshot'],
          where: {
            booking: {
              ...bookingWhere,
              status: {
                in: [
                  BookingStatus.CONFIRMED,
                  BookingStatus.IN_PROGRESS,
                  BookingStatus.COMPLETED,
                ],
              },
            },
          },
          _count: { _all: true },
          _sum: { unitPriceSnapshot: true },
          orderBy: { _count: { serviceId: 'desc' } },
          take: 5,
        }),
        this.prisma.staff.findMany({
          where: {
            businessId,
            deletedAt: null,
            ...(query.branchId ? { branchId: query.branchId } : {}),
          },
          select: { id: true, displayName: true },
          orderBy: { displayName: 'asc' },
        }),
        this.prisma.booking.groupBy({
          by: ['staffId', 'status'],
          where: bookingWhere,
          _count: { _all: true },
          _sum: { totalPriceAmount: true },
        }),
        this.prisma.booking.findMany({
          where: bookingWhere,
          select: {
            startAt: true,
            status: true,
            totalPriceAmount: true,
          },
          orderBy: { startAt: 'asc' },
        }),
      ]);

    const byStatus: Record<BookingStatus, number> = {
      [BookingStatus.PENDING]: 0,
      [BookingStatus.CONFIRMED]: 0,
      [BookingStatus.IN_PROGRESS]: 0,
      [BookingStatus.COMPLETED]: 0,
      [BookingStatus.CANCELLED]: 0,
      [BookingStatus.REJECTED]: 0,
      [BookingStatus.NO_SHOW]: 0,
    };

    let totalBookings = 0;
    let completedRevenueAmount = 0;
    let projectedRevenueAmount = 0;

    for (const row of statusGroups) {
      const status = row.status as BookingStatus;
      const count = row._count._all;
      const sum = row._sum.totalPriceAmount ?? 0;

      byStatus[status] = count;
      totalBookings += count;

      if (status === BookingStatus.COMPLETED) {
        completedRevenueAmount += sum;
      } else if (
        status === BookingStatus.CONFIRMED ||
        status === BookingStatus.IN_PROGRESS
      ) {
        projectedRevenueAmount += sum;
      }
    }

    const cancellationRate =
      totalBookings > 0
        ? Number(((byStatus[BookingStatus.CANCELLED] / totalBookings) * 100).toFixed(1))
        : 0;
    const noShowRate =
      totalBookings > 0
        ? Number(((byStatus[BookingStatus.NO_SHOW] / totalBookings) * 100).toFixed(1))
        : 0;

    const staffMap = new Map(
      staffRows.map((s) => [
        s.id,
        {
          staffId: s.id,
          displayName: s.displayName,
          totalBookings: 0,
          completedBookings: 0,
          cancelledBookings: 0,
          noShowBookings: 0,
          completedRevenueAmount: 0,
        },
      ]),
    );

    for (const row of staffBookingGroups) {
      const entry = staffMap.get(row.staffId);
      if (!entry) continue;
      const count = row._count._all;
      const sum = row._sum.totalPriceAmount ?? 0;
      entry.totalBookings += count;

      if (row.status === BookingStatus.COMPLETED) {
        entry.completedBookings += count;
        entry.completedRevenueAmount += sum;
      } else if (row.status === BookingStatus.CANCELLED) {
        entry.cancelledBookings += count;
      } else if (row.status === BookingStatus.NO_SHOW) {
        entry.noShowBookings += count;
      }
    }

    // Build continuous daily time-series (Vietnam UTC+7) & peak-hour distribution
    const dailyMap = new Map<
      string,
      {
        date: string;
        label: string;
        completedRevenueAmount: number;
        projectedRevenueAmount: number;
        bookingCount: number;
        completedCount: number;
      }
    >();

    // Determine clean 10-14 day display window covering actual bookings
    const anchorEnd =
      rawBookings.length > 0
        ? new Date(
            Math.max(
              now.getTime(),
              rawBookings[rawBookings.length - 1].startAt.getTime(),
            ),
          )
        : now;
    const anchorStart =
      query.from && query.to
        ? new Date(`${query.from}T00:00:00.000Z`)
        : rawBookings.length > 0
          ? new Date(
              Math.min(
                rawBookings[0].startAt.getTime(),
                anchorEnd.getTime() - 13 * 24 * 60 * 60 * 1000,
              ),
            )
          : new Date(anchorEnd.getTime() - 13 * 24 * 60 * 60 * 1000);

    const startDay = new Date(
      Math.min(anchorStart.getTime(), anchorEnd.getTime() - 6 * 24 * 60 * 60 * 1000),
    );
    const totalDays = Math.min(
      31,
      Math.max(
        7,
        Math.ceil(
          (anchorEnd.getTime() - startDay.getTime()) / (24 * 60 * 60 * 1000),
        ) + 1,
      ),
    );
    const windowStart = new Date(
      anchorEnd.getTime() - (totalDays - 1) * 24 * 60 * 60 * 1000,
    );

    for (let i = 0; i < totalDays; i += 1) {
      const d = new Date(windowStart.getTime() + i * 24 * 60 * 60 * 1000);
      const { ymd, label } = toVnDateParts(d);
      dailyMap.set(ymd, {
        date: ymd,
        label,
        completedRevenueAmount: 0,
        projectedRevenueAmount: 0,
        bookingCount: 0,
        completedCount: 0,
      });
    }

    const hourlyMap = new Map<
      number,
      { hour: number; label: string; bookingCount: number; revenueAmount: number }
    >();
    for (let h = 8; h <= 20; h += 1) {
      hourlyMap.set(h, {
        hour: h,
        label: `${String(h).padStart(2, '0')}h`,
        bookingCount: 0,
        revenueAmount: 0,
      });
    }

    const DAY_ORDER = [
      { dayOfWeek: 1, dayLabel: 'T2' },
      { dayOfWeek: 2, dayLabel: 'T3' },
      { dayOfWeek: 3, dayLabel: 'T4' },
      { dayOfWeek: 4, dayLabel: 'T5' },
      { dayOfWeek: 5, dayLabel: 'T6' },
      { dayOfWeek: 6, dayLabel: 'T7' },
      { dayOfWeek: 0, dayLabel: 'CN' },
    ];
    const SLOT_DEFS = [
      { slotIndex: 0, slotLabel: 'Sáng' },
      { slotIndex: 1, slotLabel: 'Trưa' },
      { slotIndex: 2, slotLabel: 'Chiều' },
      { slotIndex: 3, slotLabel: 'Tối' },
    ];
    const heatmapMap = new Map<
      string,
      {
        dayOfWeek: number;
        dayLabel: string;
        slotIndex: number;
        slotLabel: string;
        bookingCount: number;
        revenueAmount: number;
      }
    >();
    for (const d of DAY_ORDER) {
      for (const s of SLOT_DEFS) {
        heatmapMap.set(`${d.dayOfWeek}-${s.slotIndex}`, {
          dayOfWeek: d.dayOfWeek,
          dayLabel: d.dayLabel,
          slotIndex: s.slotIndex,
          slotLabel: s.slotLabel,
          bookingCount: 0,
          revenueAmount: 0,
        });
      }
    }

    for (const bk of rawBookings) {
      const status = bk.status as BookingStatus;
      const { ymd, label, hour, dayOfWeek } = toVnDateParts(bk.startAt);
      const amount = bk.totalPriceAmount ?? 0;

      const dayBucket = dailyMap.get(ymd) ?? {
        date: ymd,
        label,
        completedRevenueAmount: 0,
        projectedRevenueAmount: 0,
        bookingCount: 0,
        completedCount: 0,
      };
      dayBucket.bookingCount += 1;
      if (status === BookingStatus.COMPLETED) {
        dayBucket.completedCount += 1;
        dayBucket.completedRevenueAmount += amount;
      } else if (
        status === BookingStatus.CONFIRMED ||
        status === BookingStatus.IN_PROGRESS ||
        status === BookingStatus.PENDING
      ) {
        dayBucket.projectedRevenueAmount += amount;
      }
      dailyMap.set(ymd, dayBucket);

      if (
        status !== BookingStatus.CANCELLED &&
        status !== BookingStatus.REJECTED
      ) {
        const clampedHour = Math.min(20, Math.max(8, hour));
        const hrBucket = hourlyMap.get(clampedHour);
        if (hrBucket) {
          hrBucket.bookingCount += 1;
          hrBucket.revenueAmount += amount;
        }
        const slotIndex = hour < 11 ? 0 : hour < 14 ? 1 : hour < 17 ? 2 : 3;
        const hmCell = heatmapMap.get(`${dayOfWeek}-${slotIndex}`);
        if (hmCell) {
          hmCell.bookingCount += 1;
          hmCell.revenueAmount += amount;
        }
      }
    }

    const dailySeries = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    const hourlyDistribution = Array.from(hourlyMap.values()).sort(
      (a, b) => a.hour - b.hour,
    );
    const heatmapMatrix = Array.from(heatmapMap.values());

    return {
      businessId,
      branchId: query.branchId ?? null,
      from: fromStr,
      to: toStr,
      currency: 'VND',
      summary: {
        totalBookings,
        byStatus,
        cancellationRate,
        noShowRate,
        completedRevenueAmount,
        projectedRevenueAmount,
        paidRevenueAmount: paidAgg._sum.totalPriceAmount ?? 0,
      },
      topServices: topServiceGroups.map((item) => ({
        serviceId: item.serviceId,
        serviceName: item.serviceNameSnapshot,
        bookingCount: item._count._all,
        revenueAmount: item._sum.unitPriceSnapshot ?? 0,
      })),
      staffPerformance: Array.from(staffMap.values()).sort(
        (a, b) => b.completedRevenueAmount - a.completedRevenueAmount,
      ),
      dailySeries,
      hourlyDistribution,
      heatmapMatrix,
    };
  }
}
