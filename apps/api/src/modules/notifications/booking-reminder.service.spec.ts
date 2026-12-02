import { Test } from '@nestjs/testing';
import { NotificationType } from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { BookingReminderService } from './booking-reminder.service';

describe('BookingReminderService', () => {
  let service: BookingReminderService;
  let prisma: {
    booking: { findMany: jest.Mock; updateMany: jest.Mock };
    notification: { create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      booking: { findMany: jest.fn(), updateMany: jest.fn() },
      notification: { create: jest.fn() },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        BookingReminderService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(BookingReminderService);
  });

  it('atomically claims due bookings and creates BOOKING_REMINDER notifications', async () => {
    const now = new Date('2026-12-05T08:00:00.000Z');
    prisma.booking.findMany.mockResolvedValue([
      {
        id: 'bk-1',
        bookingCode: 'BK-261205-AA11',
        customerId: 'cust-1',
        startAt: new Date('2026-12-05T09:30:00.000Z'),
        branch: { name: 'Classic Saigon — Quận 1' },
        staff: { displayName: 'Anh Tuấn Barber' },
      },
    ]);
    prisma.booking.updateMany.mockResolvedValue({ count: 1 });
    prisma.notification.create.mockResolvedValue({});

    const sent = await service.processDueReminders(now);

    expect(sent).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'cust-1',
          type: NotificationType.BOOKING_REMINDER,
        }),
      }),
    );
  });
});
