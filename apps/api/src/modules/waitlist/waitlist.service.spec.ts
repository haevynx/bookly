import { Test } from '@nestjs/testing';
import { BookingStatus, NotificationType, WaitlistStatus } from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { WaitlistService } from './waitlist.service';

describe('WaitlistService', () => {
  let service: WaitlistService;
  let prisma: {
    branch: { findUnique: jest.Mock };
    waitlistEntry: { findMany: jest.Mock; updateMany: jest.Mock };
    notification: { createMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      branch: { findUnique: jest.fn() },
      waitlistEntry: { findMany: jest.fn(), updateMany: jest.fn() },
      notification: { createMany: jest.fn() },
      $transaction: jest.fn(async (ops) => Promise.all(ops)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [WaitlistService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(WaitlistService);
  });

  it('notifies matching waiting customers when a booking is cancelled', async () => {
    prisma.branch.findUnique.mockResolvedValue({
      timezone: 'Asia/Ho_Chi_Minh',
      name: 'Classic Saigon — Quận 1',
    });
    prisma.waitlistEntry.findMany.mockResolvedValue([
      { id: 'wl-1', customerId: 'cust-waiting', preferredDate: '2026-12-05' },
    ]);

    const notified = await service.handleBookingCancelled({
      bookingId: 'bk-1',
      bookingCode: 'BK-261205-ABCD',
      businessId: 'biz-1',
      branchId: 'br-1',
      branchName: 'Classic Saigon — Quận 1',
      customerId: 'cust-cancelling',
      customerName: 'Nam',
      staffId: 'st-1',
      staffDisplayName: 'Anh Tuấn',
      status: BookingStatus.CANCELLED,
      startAt: '2026-12-05T03:00:00.000Z',
      actorUserId: 'cust-cancelling',
      actedByShop: false,
    });

    expect(notified).toBe(1);
    expect(prisma.waitlistEntry.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['wl-1'] } },
        data: expect.objectContaining({ status: WaitlistStatus.NOTIFIED }),
      }),
    );
    expect(prisma.notification.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            userId: 'cust-waiting',
            type: NotificationType.WAITLIST_SLOT_OPENED,
          }),
        ],
      }),
    );
  });
});
