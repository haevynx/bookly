import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  BookingStatus,
  BusinessMemberRole,
  NotificationType,
} from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import {
  BOOKING_EVENTS,
  type BookingDomainEventPayload,
} from '../bookings/events/booking.events';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationsListener {
  private readonly logger = new Logger(NotificationsListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @OnEvent(BOOKING_EVENTS.CREATED)
  async handleBookingCreated(event: BookingDomainEventPayload): Promise<void> {
    try {
      const customerTitle =
        event.status === BookingStatus.CONFIRMED
          ? `Đặt lịch thành công (${event.bookingCode})`
          : `Đã gửi yêu cầu đặt lịch (${event.bookingCode})`;
      const customerBody =
        event.status === BookingStatus.CONFIRMED
          ? `Lịch hẹn tại ${event.branchName} với ${event.staffDisplayName} đã được xác nhận.`
          : `Lịch hẹn tại ${event.branchName} đang chờ cửa hàng xác nhận.`;

      await this.notificationsService.createForUsers([event.customerId], {
        type: NotificationType.BOOKING_CREATED,
        title: customerTitle,
        body: customerBody,
        data: {
          bookingId: event.bookingId,
          bookingCode: event.bookingCode,
          branchId: event.branchId,
        },
      });

      const shopRecipients = await this.getShopRecipientUserIds(
        event.businessId,
        event.staffId,
        event.customerId,
      );

      await this.notificationsService.createForUsers(shopRecipients, {
        type: NotificationType.BOOKING_CREATED,
        title: `Lịch hẹn mới ${event.bookingCode}`,
        body: `Khách ${event.customerName} vừa đặt lịch với ${event.staffDisplayName} tại ${event.branchName}.`,
        data: {
          bookingId: event.bookingId,
          bookingCode: event.bookingCode,
          branchId: event.branchId,
        },
      });
    } catch (error) {
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to dispatch BOOKING_CREATED notifications',
      );
    }
  }

  @OnEvent(BOOKING_EVENTS.CONFIRMED)
  async handleBookingConfirmed(
    event: BookingDomainEventPayload,
  ): Promise<void> {
    try {
      await this.notificationsService.createForUsers([event.customerId], {
        type: NotificationType.BOOKING_CONFIRMED,
        title: `Lịch hẹn ${event.bookingCode} đã được xác nhận`,
        body: `${event.branchName} đã xác nhận lịch hẹn của bạn với ${event.staffDisplayName}.`,
        data: {
          bookingId: event.bookingId,
          bookingCode: event.bookingCode,
          branchId: event.branchId,
        },
      });
    } catch (error) {
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to dispatch BOOKING_CONFIRMED notifications',
      );
    }
  }

  @OnEvent(BOOKING_EVENTS.REJECTED)
  async handleBookingRejected(event: BookingDomainEventPayload): Promise<void> {
    try {
      await this.notificationsService.createForUsers([event.customerId], {
        type: NotificationType.BOOKING_REJECTED,
        title: `Lịch hẹn ${event.bookingCode} bị từ chối`,
        body: event.reason
          ? `${event.branchName} từ chối lịch hẹn: ${event.reason}`
          : `${event.branchName} không thể tiếp nhận lịch hẹn của bạn.`,
        data: {
          bookingId: event.bookingId,
          bookingCode: event.bookingCode,
          branchId: event.branchId,
        },
      });
    } catch (error) {
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to dispatch BOOKING_REJECTED notifications',
      );
    }
  }

  @OnEvent(BOOKING_EVENTS.CANCELLED)
  async handleBookingCancelled(
    event: BookingDomainEventPayload,
  ): Promise<void> {
    try {
      if (event.actedByShop) {
        await this.notificationsService.createForUsers([event.customerId], {
          type: NotificationType.BOOKING_CANCELLED,
          title: `Lịch hẹn ${event.bookingCode} đã bị hủy bởi cửa hàng`,
          body: event.reason
            ? `${event.branchName} đã hủy lịch hẹn: ${event.reason}`
            : `${event.branchName} đã hủy lịch hẹn của bạn.`,
          data: {
            bookingId: event.bookingId,
            bookingCode: event.bookingCode,
            branchId: event.branchId,
          },
        });
      } else {
        const shopRecipients = await this.getShopRecipientUserIds(
          event.businessId,
          event.staffId,
          event.customerId,
        );
        await this.notificationsService.createForUsers(shopRecipients, {
          type: NotificationType.BOOKING_CANCELLED,
          title: `Khách đã hủy lịch ${event.bookingCode}`,
          body: `Khách ${event.customerName} đã hủy lịch với ${event.staffDisplayName} tại ${event.branchName}.`,
          data: {
            bookingId: event.bookingId,
            bookingCode: event.bookingCode,
            branchId: event.branchId,
          },
        });
      }
    } catch (error) {
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to dispatch BOOKING_CANCELLED notifications',
      );
    }
  }

  @OnEvent(BOOKING_EVENTS.RESCHEDULED)
  async handleBookingRescheduled(
    event: BookingDomainEventPayload,
  ): Promise<void> {
    try {
      const recipients = event.actedByShop
        ? [event.customerId]
        : await this.getShopRecipientUserIds(
            event.businessId,
            event.staffId,
            event.customerId,
          );

      await this.notificationsService.createForUsers(recipients, {
        type: NotificationType.BOOKING_RESCHEDULED,
        title: `Lịch hẹn ${event.bookingCode} đã được đổi giờ`,
        body: `Lịch hẹn tại ${event.branchName} với ${event.staffDisplayName} đã đổi sang thời gian mới.`,
        data: {
          bookingId: event.bookingId,
          bookingCode: event.bookingCode,
          branchId: event.branchId,
        },
      });
    } catch (error) {
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to dispatch BOOKING_RESCHEDULED notifications',
      );
    }
  }

  private async getShopRecipientUserIds(
    businessId: string,
    staffId: string,
    excludeUserId?: string,
  ): Promise<string[]> {
    const [owners, staff] = await Promise.all([
      this.prisma.businessMember.findMany({
        where: {
          businessId,
          role: BusinessMemberRole.OWNER,
          isActive: true,
        },
        select: { userId: true },
      }),
      this.prisma.staff.findUnique({
        where: { id: staffId },
        select: { userId: true },
      }),
    ]);

    const ids = owners.map((o) => o.userId);
    if (staff?.userId) {
      ids.push(staff.userId);
    }

    return ids.filter((id) => id !== excludeUserId);
  }
}
