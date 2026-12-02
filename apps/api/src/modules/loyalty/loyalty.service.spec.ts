import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service';
import { LOYALTY_STAMPS_TARGET, LoyaltyService } from './loyalty.service';

describe('LoyaltyService', () => {
  let service: LoyaltyService;
  let prisma: {
    loyaltyAccount: { updateMany: jest.Mock; findUniqueOrThrow: jest.Mock };
    loyaltyTransaction: { create: jest.Mock };
    voucher: { create: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      loyaltyAccount: {
        updateMany: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      loyaltyTransaction: { create: jest.fn() },
      voucher: { create: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [LoyaltyService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(LoyaltyService);
  });

  it('rejects redemption when customer has fewer than 5 stamps', async () => {
    prisma.loyaltyAccount.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.redeemStampsForVoucher('user-1', 'biz-1'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.voucher.create).not.toHaveBeenCalled();
  });

  it('atomically deducts 5 stamps and mints a personal 50k reward voucher', async () => {
    prisma.loyaltyAccount.updateMany.mockResolvedValue({ count: 1 });
    prisma.loyaltyAccount.findUniqueOrThrow.mockResolvedValue({ id: 'acc-1' });
    const now = new Date();
    prisma.voucher.create.mockResolvedValue({
      id: 'v-loyal',
      businessId: 'biz-1',
      branchId: null,
      code: 'LOYAL-ABC123',
      title: 'Quà tri ân khách quen (-50.000đ)',
      description: 'Đổi từ 5 tem',
      discountType: 'FIXED_AMOUNT',
      discountValue: 50_000,
      maxDiscountAmount: null,
      minOrderAmount: 0,
      usageLimit: 1,
      usedCount: 0,
      startsAt: now,
      expiresAt: now,
      isActive: true,
    });

    const voucher = await service.redeemStampsForVoucher('user-1', 'biz-1');

    expect(voucher.code).toBe('LOYAL-ABC123');
    expect(voucher.discountValue).toBe(50_000);
    expect(prisma.loyaltyTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          accountId: 'acc-1',
          stampsDelta: -LOYALTY_STAMPS_TARGET,
        }),
      }),
    );
  });
});
