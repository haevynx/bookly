import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  type BusinessWaitlistItem,
  BusinessStatus,
  NotificationType,
  type WaitlistEntryItem,
  WaitlistStatus,
} from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import {
  BOOKING_EVENTS,
  type BookingDomainEventPayload,
} from '../bookings/events/booking.events';
import { getLocalDateParts } from '../schedules/utils/timezone.helper';
import { CreateWaitlistDto } from './dto/create-waitlist.dto';

@Injectable()
export class WaitlistService {
  private readonly logger = new Logger(WaitlistService.name);

  constructor(private readonly prisma: PrismaService) {}

  async joinWaitlist(
    customerId: string,
    dto: CreateWaitlistDto,
  ): Promise<WaitlistEntryItem> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: dto.branchId,
        deletedAt: null,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        id: true,
        businessId: true,
        name: true,
        business: { select: { name: true } },
      },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const existing = await this.prisma.waitlistEntry.findFirst({
      where: {
        customerId,
        branchId: branch.id,
        preferredDate: dto.preferredDate,
        status: WaitlistStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException({
        code: 'WAITLIST_ALREADY_JOINED',
        message: 'Bạn đã đăng ký nhận thông báo slot trống cho ngày này rồi.',
      });
    }

    const created = await this.prisma.waitlistEntry.create({
      data: {
        businessId: branch.businessId,
        branchId: branch.id,
        customerId,
        staffId: dto.staffId ?? null,
        preferredDate: dto.preferredDate,
        preferredStartTime: dto.preferredStartTime ?? null,
        serviceIds: dto.serviceIds,
        status: WaitlistStatus.ACTIVE,
      },
      include: {
        branch: { select: { name: true } },
        business: { select: { name: true } },
        staff: { select: { displayName: true } },
      },
    });

    return this.serializeEntry(created);
  }

  async listMyWaitlist(customerId: string): Promise<WaitlistEntryItem[]> {
    const rows = await this.prisma.waitlistEntry.findMany({
      where: {
        customerId,
        status: { in: [WaitlistStatus.ACTIVE, WaitlistStatus.NOTIFIED] },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        branch: { select: { name: true } },
        business: { select: { name: true } },
        staff: { select: { displayName: true } },
      },
    });

    return rows.map((r) => this.serializeEntry(r));
  }

  async cancelWaitlist(customerId: string, entryId: string): Promise<void> {
    const existing = await this.prisma.waitlistEntry.findFirst({
      where: { id: entryId, customerId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Waitlist entry not found',
      });
    }

    await this.prisma.waitlistEntry.update({
      where: { id: entryId },
      data: { status: WaitlistStatus.CANCELLED },
    });
  }

  @OnEvent(BOOKING_EVENTS.CANCELLED)
  async handleBookingCancelled(
    payload: BookingDomainEventPayload,
  ): Promise<number> {
    const branch = await this.prisma.branch.findUnique({
      where: { id: payload.branchId },
      select: { timezone: true, name: true },
    });
    const timezone = branch?.timezone ?? 'Asia/Ho_Chi_Minh';
    const localDate = getLocalDateParts(new Date(payload.startAt), timezone).dateStr;

    const waitingEntries = await this.prisma.waitlistEntry.findMany({
      where: {
        branchId: payload.branchId,
        preferredDate: localDate,
        status: WaitlistStatus.ACTIVE,
        customerId: { not: payload.customerId },
        OR: [{ staffId: null }, { staffId: payload.staffId }],
      },
      select: {
        id: true,
        customerId: true,
        preferredDate: true,
      },
    });

    if (waitingEntries.length === 0) {
      return 0;
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.waitlistEntry.updateMany({
        where: { id: { in: waitingEntries.map((e) => e.id) } },
        data: { status: WaitlistStatus.NOTIFIED, notifiedAt: now },
      }),
      this.prisma.notification.createMany({
        data: waitingEntries.map((entry) => ({
          userId: entry.customerId,
          type: NotificationType.WAITLIST_SLOT_OPENED,
          title: `Có khung giờ trống ngày ${localDate}!`,
          body: `${payload.branchName} vừa có khách hủy lịch với ${payload.staffDisplayName}. Mở Bookly để giữ chỗ ngay!`,
          data: {
            branchId: payload.branchId,
            preferredDate: localDate,
            waitlistEntryId: entry.id,
          },
        })),
      }),
    ]);

    this.logger.log(
      `Notified ${waitingEntries.length} waitlist customer(s) for ${payload.branchName} on ${localDate}`,
    );
    return waitingEntries.length;
  }

  async listBusinessWaitlist(
    businessId: string,
    filters?: { branchId?: string; status?: WaitlistStatus },
  ): Promise<BusinessWaitlistItem[]> {
    const [entries, services] = await Promise.all([
      this.prisma.waitlistEntry.findMany({
        where: {
          businessId,
          ...(filters?.branchId ? { branchId: filters.branchId } : {}),
          ...(filters?.status ? { status: filters.status } : {}),
        },
        orderBy: [{ preferredDate: 'asc' }, { createdAt: 'desc' }],
        take: 100,
        include: {
          branch: { select: { name: true } },
          staff: { select: { displayName: true } },
          customer: {
            select: { id: true, fullName: true, phone: true, email: true },
          },
        },
      }),
      this.prisma.service.findMany({
        where: { businessId, deletedAt: null },
        select: { id: true, name: true },
      }),
    ]);

    const serviceNameMap = new Map(services.map((s) => [s.id, s.name] as const));

    return entries.map((r) => {
      const ids = Array.isArray(r.serviceIds) ? (r.serviceIds as string[]) : [];
      return {
        id: r.id,
        branchId: r.branchId,
        branchName: r.branch.name,
        customerId: r.customer.id,
        customerName: r.customer.fullName,
        customerPhone: r.customer.phone,
        customerEmail: r.customer.email,
        staffId: r.staffId,
        staffName: r.staff?.displayName ?? null,
        preferredDate: r.preferredDate,
        preferredStartTime: r.preferredStartTime,
        serviceIds: ids,
        serviceNames: ids
          .map((id) => serviceNameMap.get(id))
          .filter((name): name is string => Boolean(name)),
        status: r.status as WaitlistStatus,
        notifiedAt: r.notifiedAt ? r.notifiedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }

  async updateBusinessWaitlistStatus(
    businessId: string,
    entryId: string,
    status: WaitlistStatus,
  ): Promise<{ id: string; status: WaitlistStatus; notifiedAt: string | null }> {
    const existing = await this.prisma.waitlistEntry.findFirst({
      where: { id: entryId, businessId },
      select: { id: true, notifiedAt: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Waitlist entry not found',
      });
    }

    const updated = await this.prisma.waitlistEntry.update({
      where: { id: existing.id },
      data: {
        status,
        ...(status === WaitlistStatus.NOTIFIED && !existing.notifiedAt
          ? { notifiedAt: new Date() }
          : {}),
      },
      select: { id: true, status: true, notifiedAt: true },
    });

    return {
      id: updated.id,
      status: updated.status as WaitlistStatus,
      notifiedAt: updated.notifiedAt ? updated.notifiedAt.toISOString() : null,
    };
  }

  private serializeEntry(r: {
    id: string;
    branchId: string;
    staffId: string | null;
    preferredDate: string;
    preferredStartTime: string | null;
    serviceIds: unknown;
    status: string;
    notifiedAt: Date | null;
    createdAt: Date;
    branch: { name: string };
    business: { name: string };
    staff: { displayName: string } | null;
  }): WaitlistEntryItem {
    return {
      id: r.id,
      branchId: r.branchId,
      branchName: r.branch.name,
      businessName: r.business.name,
      staffId: r.staffId,
      staffName: r.staff?.displayName ?? null,
      preferredDate: r.preferredDate,
      preferredStartTime: r.preferredStartTime,
      serviceIds: Array.isArray(r.serviceIds)
        ? (r.serviceIds as string[])
        : [],
      status: r.status as WaitlistStatus,
      notifiedAt: r.notifiedAt ? r.notifiedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    };
  }
}
