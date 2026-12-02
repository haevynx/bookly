import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BookingStatus } from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  let service: ReviewsService;
  let prisma: {
    booking: { findFirst: jest.Mock };
    review: {
      create: jest.Mock;
      aggregate: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    branch: { update: jest.Mock };
    business: { update: jest.Mock };
    staff: { update: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      booking: { findFirst: jest.fn() },
      review: {
        create: jest.fn(),
        aggregate: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      branch: { update: jest.fn() },
      business: { update: jest.fn() },
      staff: { update: jest.fn() },
      $transaction: jest.fn(async (cb) =>
        typeof cb === 'function' ? cb(prisma) : Promise.all(cb),
      ),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [ReviewsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(ReviewsService);
  });

  it('rejects review if booking belongs to another customer', async () => {
    prisma.booking.findFirst.mockResolvedValue({
      id: 'bk-1',
      customerId: 'other-user',
      status: BookingStatus.COMPLETED,
      review: null,
    });

    await expect(
      service.createReview('cust-1', 'bk-1', {
        branchRating: 5,
        staffRating: 5,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects review if booking is not COMPLETED', async () => {
    prisma.booking.findFirst.mockResolvedValue({
      id: 'bk-1',
      customerId: 'cust-1',
      status: BookingStatus.CONFIRMED,
      review: null,
    });

    await expect(
      service.createReview('cust-1', 'bk-1', {
        branchRating: 5,
        staffRating: 5,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate review for the same booking', async () => {
    prisma.booking.findFirst.mockResolvedValue({
      id: 'bk-1',
      customerId: 'cust-1',
      status: BookingStatus.COMPLETED,
      review: { id: 'rev-existing' },
    });

    await expect(
      service.createReview('cust-1', 'bk-1', {
        branchRating: 5,
        staffRating: 5,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('creates review and updates branch, business, and staff ratings atomically', async () => {
    prisma.booking.findFirst.mockResolvedValue({
      id: 'bk-1',
      businessId: 'biz-1',
      branchId: 'br-1',
      staffId: 'st-1',
      customerId: 'cust-1',
      status: BookingStatus.COMPLETED,
      review: null,
    });
    prisma.review.create.mockResolvedValue({
      id: 'rev-1',
      bookingId: 'bk-1',
      businessId: 'biz-1',
      branchId: 'br-1',
      staffId: 'st-1',
      customerId: 'cust-1',
      branchRating: 5,
      staffRating: 4,
      comment: 'Great fade!',
      ownerReply: null,
      ownerRepliedAt: null,
      createdAt: new Date('2026-11-30T10:00:00Z'),
      branch: { name: 'Classic Saigon Q1' },
      staff: { displayName: 'Anh Tuấn' },
      customer: { fullName: 'Nguyễn Hoàng Nam' },
    });
    prisma.review.aggregate
      .mockResolvedValueOnce({ _avg: { branchRating: 4.8 }, _count: { id: 5 } })
      .mockResolvedValueOnce({ _avg: { branchRating: 4.9 }, _count: { id: 10 } })
      .mockResolvedValueOnce({ _avg: { staffRating: 4.5 }, _count: { id: 2 } });

    const res = await service.createReview('cust-1', 'bk-1', {
      branchRating: 5,
      staffRating: 4,
      comment: 'Great fade!',
    });

    expect(res.id).toBe('rev-1');
    expect(res.branchRating).toBe(5);
    expect(prisma.branch.update).toHaveBeenCalledWith({
      where: { id: 'br-1' },
      data: { ratingAvg: 4.8, reviewCount: 5 },
    });
    expect(prisma.business.update).toHaveBeenCalledWith({
      where: { id: 'biz-1' },
      data: { ratingAvg: 4.9, reviewCount: 10 },
    });
    expect(prisma.staff.update).toHaveBeenCalledWith({
      where: { id: 'st-1' },
      data: { ratingAvg: 4.5, reviewCount: 2 },
    });
  });

  it('enforces cross-tenant isolation when replying to a review', async () => {
    prisma.review.findFirst.mockResolvedValue(null);

    await expect(
      service.replyToReview('biz-A', 'rev-from-biz-B', { reply: 'Thanks!' }),
    ).rejects.toThrow(NotFoundException);
  });
});
