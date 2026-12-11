import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type LoyaltyAccountSummary,
  VoucherDiscountType,
  type VoucherItem,
} from '@bookly/shared-types';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';

export const LOYALTY_STAMPS_TARGET = 5;
export const LOYALTY_REWARD_VND = 50_000;

@Injectable()
export class LoyaltyService {
  constructor(private readonly prisma: PrismaService) {}

  async listMyLoyaltyAccounts(
    userId: string,
  ): Promise<LoyaltyAccountSummary[]> {
    const accounts = await this.prisma.loyaltyAccount.findMany({
      where: {
        userId,
        business: { deletedAt: null },
      },
      orderBy: [{ stampsCount: 'desc' }, { updatedAt: 'desc' }],
      select: {
        id: true,
        businessId: true,
        stampsCount: true,
        lifetimeStamps: true,
        pointsBalance: true,
        business: {
          select: { name: true, logoUrl: true },
        },
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            stampsDelta: true,
            pointsDelta: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return accounts.map((acc) => ({
      id: acc.id,
      businessId: acc.businessId,
      businessName: acc.business.name,
      businessLogoUrl: acc.business.logoUrl,
      stampsCount: acc.stampsCount,
      stampsTarget: LOYALTY_STAMPS_TARGET,
      lifetimeStamps: acc.lifetimeStamps,
      pointsBalance: acc.pointsBalance,
      canRedeemReward: acc.stampsCount >= LOYALTY_STAMPS_TARGET,
      recentTransactions: acc.transactions.map((tx) => ({
        id: tx.id,
        stampsDelta: tx.stampsDelta,
        pointsDelta: tx.pointsDelta,
        reason: tx.reason,
        createdAt: tx.createdAt.toISOString(),
      })),
    }));
  }

  /**
   * Awards +1 stamp and proportional points (1 pt / 10,000 VND) idempotently when
   * a booking transitions to COMPLETED.
   */
  async awardForCompletedBooking(
    tx: Prisma.TransactionClient,
    params: {
      userId: string;
      businessId: string;
      bookingId: string;
      bookingCode: string;
      branchName: string;
      totalPriceAmount: number;
    },
  ): Promise<void> {
    const alreadyAwarded = await tx.loyaltyTransaction.findFirst({
      where: { bookingId: params.bookingId },
      select: { id: true },
    });
    if (alreadyAwarded) {
      return;
    }

    const pointsEarned = Math.max(1, Math.floor(params.totalPriceAmount / 10_000));

    const account = await tx.loyaltyAccount.upsert({
      where: {
        userId_businessId: {
          userId: params.userId,
          businessId: params.businessId,
        },
      },
      create: {
        userId: params.userId,
        businessId: params.businessId,
        stampsCount: 1,
        lifetimeStamps: 1,
        pointsBalance: pointsEarned,
      },
      update: {
        stampsCount: { increment: 1 },
        lifetimeStamps: { increment: 1 },
        pointsBalance: { increment: pointsEarned },
      },
      select: { id: true },
    });

    await tx.loyaltyTransaction.create({
      data: {
        accountId: account.id,
        bookingId: params.bookingId,
        stampsDelta: 1,
        pointsDelta: pointsEarned,
        reason: `Hoàn tất lịch hẹn ${params.bookingCode} tại ${params.branchName}`,
      },
    });
  }

  async redeemStampsForVoucher(
    userId: string,
    businessId: string,
  ): Promise<VoucherItem> {
    const voucher = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.loyaltyAccount.updateMany({
        where: {
          userId,
          businessId,
          stampsCount: { gte: LOYALTY_STAMPS_TARGET },
        },
        data: {
          stampsCount: { decrement: LOYALTY_STAMPS_TARGET },
        },
      });

      if (updated.count !== 1) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_STAMPS',
          message: `Bạn cần tối thiểu ${LOYALTY_STAMPS_TARGET} tem tích lũy để đổi ưu đãi ${LOYALTY_REWARD_VND.toLocaleString('vi-VN')}đ`,
        });
      }

      const account = await tx.loyaltyAccount.findUniqueOrThrow({
        where: { userId_businessId: { userId, businessId } },
        select: { id: true },
      });

      const code = `LOYAL-${randomBytes(3).toString('hex').toUpperCase()}`;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

      const createdVoucher = await tx.voucher.create({
        data: {
          businessId,
          code,
          title: `Quà tri ân khách quen (-${LOYALTY_REWARD_VND.toLocaleString('vi-VN')}đ)`,
          description: `Đổi từ ${LOYALTY_STAMPS_TARGET} tem tích lũy Bookly.`,
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: LOYALTY_REWARD_VND,
          minOrderAmount: 0,
          usageLimit: 1,
          startsAt: now,
          expiresAt,
          isActive: true,
        },
      });

      await tx.loyaltyTransaction.create({
        data: {
          accountId: account.id,
          stampsDelta: -LOYALTY_STAMPS_TARGET,
          pointsDelta: 0,
          reason: `Đổi ${LOYALTY_STAMPS_TARGET} tem lấy mã ưu đãi ${code}`,
        },
      });

      return createdVoucher;
    });

    return {
      id: voucher.id,
      businessId: voucher.businessId,
      branchId: voucher.branchId,
      code: voucher.code,
      title: voucher.title,
      description: voucher.description,
      discountType: voucher.discountType as VoucherDiscountType,
      discountValue: voucher.discountValue,
      maxDiscountAmount: voucher.maxDiscountAmount,
      minOrderAmount: voucher.minOrderAmount,
      usageLimit: voucher.usageLimit,
      usedCount: voucher.usedCount,
      startsAt: voucher.startsAt.toISOString(),
      expiresAt: voucher.expiresAt.toISOString(),
      isActive: voucher.isActive,
    };
  }

  async adjustCustomerStamps(
    businessId: string,
    customerId: string,
    stampsDelta: number,
    reason: string,
  ): Promise<{ stampsCount: number; lifetimeStamps: number }> {
    if (stampsDelta === 0) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Số tem điều chỉnh phải khác 0',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.loyaltyAccount.findUnique({
        where: { userId_businessId: { userId: customerId, businessId } },
      });

      const currentStamps = existing?.stampsCount ?? 0;
      const nextStamps = Math.max(0, currentStamps + stampsDelta);
      const actualDelta = nextStamps - currentStamps;

      const account = await tx.loyaltyAccount.upsert({
        where: { userId_businessId: { userId: customerId, businessId } },
        create: {
          userId: customerId,
          businessId,
          stampsCount: nextStamps,
          lifetimeStamps: Math.max(0, stampsDelta),
          pointsBalance: 0,
        },
        update: {
          stampsCount: nextStamps,
          ...(stampsDelta > 0
            ? { lifetimeStamps: { increment: stampsDelta } }
            : {}),
        },
      });

      await tx.loyaltyTransaction.create({
        data: {
          accountId: account.id,
          stampsDelta: actualDelta,
          pointsDelta: 0,
          reason: reason.trim(),
        },
      });

      return {
        stampsCount: account.stampsCount,
        lifetimeStamps: account.lifetimeStamps,
      };
    });
  }
}
