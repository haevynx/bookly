import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { VoucherDiscountType } from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { VouchersService } from './vouchers.service';

describe('VouchersService', () => {
  let service: VouchersService;
  let prisma: {
    branch: { findFirst: jest.Mock };
    voucher: { findUnique: jest.Mock; updateMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      branch: { findFirst: jest.fn() },
      voucher: { findUnique: jest.fn(), updateMany: jest.fn() },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [VouchersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(VouchersService);
  });

  it('rejects voucher when order subtotal is below minOrderAmount', async () => {
    prisma.branch.findFirst.mockResolvedValue({ id: 'br-1', businessId: 'biz-1' });
    prisma.voucher.findUnique.mockResolvedValue({
      id: 'v-1',
      businessId: 'biz-1',
      branchId: null,
      code: 'WELCOME20',
      title: '20% off',
      description: null,
      discountType: VoucherDiscountType.PERCENTAGE,
      discountValue: 20,
      maxDiscountAmount: 50_000,
      minOrderAmount: 150_000,
      usageLimit: 10,
      usedCount: 1,
      startsAt: new Date(Date.now() - 10_000),
      expiresAt: new Date(Date.now() + 100_000),
      isActive: true,
    });

    await expect(
      service.validateVoucher({
        branchId: 'br-1',
        code: 'welcome20',
        subtotalAmount: 100_000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ConflictException when concurrent updateMany sees voucher exhausted', async () => {
    const tx = {
      voucher: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'v-1',
          businessId: 'biz-1',
          branchId: null,
          code: 'LAST1',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 30_000,
          maxDiscountAmount: null,
          minOrderAmount: 0,
          usageLimit: 1,
          usedCount: 0,
          startsAt: new Date(Date.now() - 10_000),
          expiresAt: new Date(Date.now() + 100_000),
          isActive: true,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    await expect(
      service.consumeVoucherInTransaction(tx as never, {
        businessId: 'biz-1',
        branchId: 'br-1',
        code: 'LAST1',
        subtotalAmount: 120_000,
      }),
    ).rejects.toThrow(ConflictException);
  });
});
