import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { BookingStatus, NotificationType } from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';

const REMINDER_POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const REMINDER_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours ahead

@Injectable()
export class BookingReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BookingReminderService.name);
  private intervalHandle: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    this.intervalHandle = setInterval(() => {
      void this.processDueReminders().catch((err: unknown) => {
        this.logger.error({ err }, 'Failed to process booking reminders');
      });
    }, REMINDER_POLL_INTERVAL_MS);
    this.intervalHandle.unref?.();
  }

  onModuleDestroy(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  /**
   * Finds CONFIRMED bookings starting within the next 2 hours that have not yet
   * received a reminder, atomically marks reminderSentAt, and creates BOOKING_REMINDER
   * notifications for those customers.
   */
  async processDueReminders(now = new Date()): Promise<number> {
    const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_MS);

    const dueBookings = await this.prisma.booking.findMany({
      where: {
        deletedAt: null,
        status: BookingStatus.CONFIRMED,
        reminderSentAt: null,
        startAt: {
          gt: now,
          lte: windowEnd,
        },
      },
      select: {
        id: true,
        bookingCode: true,
        customerId: true,
        startAt: true,
        branch: { select: { name: true } },
        staff: { select: { displayName: true } },
      },
      take: 100,
    });

    if (dueBookings.length === 0) {
      return 0;
    }

    let sentCount = 0;
    for (const bk of dueBookings) {
      const claimed = await this.prisma.booking.updateMany({
        where: { id: bk.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });

      if (claimed.count !== 1) {
        continue;
      }

      await this.prisma.notification.create({
        data: {
          userId: bk.customerId,
          type: NotificationType.BOOKING_REMINDER,
          title: `Sắp đến giờ hẹn (${bk.bookingCode})`,
          body: `Nhắc bạn có lịch hẹn tại ${bk.branch.name} với ${bk.staff.displayName} trong vòng 2 giờ tới.`,
          data: {
            bookingId: bk.id,
            bookingCode: bk.bookingCode,
            startAt: bk.startAt.toISOString(),
          },
        },
      });
      sentCount += 1;
    }

    if (sentCount > 0) {
      this.logger.log(`Dispatched ${sentCount} upcoming booking reminder(s)`);
    }

    return sentCount;
  }
}
