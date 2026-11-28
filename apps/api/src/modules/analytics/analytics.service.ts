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

    const [statusGroups, paidAgg, topServiceGroups, staffRows, staffBookingGroups] =
      await Promise.all([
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
    };
  }
}
