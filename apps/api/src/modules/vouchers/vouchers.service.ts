import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BusinessStatus,
  VoucherDiscountType,
  type VoucherItem,
  type VoucherValidationResult,
} from '@bookly/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CreateVoucherDto } from './dto/create-voucher.dto';
import { ValidateVoucherDto } from './dto/validate-voucher.dto';
import { calculateVoucherDiscount } from './utils/voucher-discount.helper';

@Injectable()
export class VouchersService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublicBranchVouchers(branchId: string): Promise<VoucherItem[]> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        deletedAt: null,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: { id: true, businessId: true },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const now = new Date();
    const vouchers = await this.prisma.voucher.findMany({
      where: {
        businessId: branch.businessId,
        isActive: true,
        startsAt: { lte: now },
        expiresAt: { gte: now },
        OR: [{ branchId: null }, { branchId: branch.id }],
      },
      orderBy: [{ discountValue: 'desc' }, { createdAt: 'desc' }],
    });

    return vouchers
      .filter((v) => v.usageLimit === null || v.usedCount < v.usageLimit)
      .map((v) => this.serializeVoucher(v));
  }

  async validateVoucher(
    dto: ValidateVoucherDto,
  ): Promise<VoucherValidationResult> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: dto.branchId,
        deletedAt: null,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: { id: true, businessId: true },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const normalizedCode = dto.code.trim().toUpperCase();
    const voucher = await this.prisma.voucher.findUnique({
      where: {
        businessId_code: {
          businessId: branch.businessId,
          code: normalizedCode,
        },
      },
    });

    const discountAmount = this.assertVoucherEligible(
      voucher,
      branch.id,
      dto.subtotalAmount,
    );

    return {
      valid: true,
      voucher: this.serializeVoucher(voucher!),
      subtotalAmount: dto.subtotalAmount,
      discountAmount,
      finalAmount: Math.max(0, dto.subtotalAmount - discountAmount),
    };
  }

  /**
   * Atomically validates and increments voucher usage inside an active Prisma transaction.
   * Uses a conditional updateMany so concurrent bookings cannot exceed usageLimit.
   */
  async consumeVoucherInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      businessId: string;
      branchId: string;
      code: string;
      subtotalAmount: number;
    },
  ): Promise<{ voucherId: string; code: string; discountAmount: number }> {
    const normalizedCode = params.code.trim().toUpperCase();
    const voucher = await tx.voucher.findUnique({
      where: {
        businessId_code: {
          businessId: params.businessId,
          code: normalizedCode,
        },
      },
    });

    const discountAmount = this.assertVoucherEligible(
      voucher,
      params.branchId,
      params.subtotalAmount,
    );

    const now = new Date();
    const updated = await tx.voucher.updateMany({
      where: {
        id: voucher!.id,
        isActive: true,
        startsAt: { lte: now },
        expiresAt: { gte: now },
        ...(voucher!.usageLimit !== null
          ? { usedCount: { lt: voucher!.usageLimit } }
          : {}),
      },
      data: {
        usedCount: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new ConflictException({
        code: 'VOUCHER_EXHAUSTED',
        message: 'Mã giảm giá vừa hết lượt sử dụng. Vui lòng thử mã khác.',
      });
    }

    return {
      voucherId: voucher!.id,
      code: voucher!.code,
      discountAmount,
    };
  }

  async listBusinessVouchers(businessId: string): Promise<VoucherItem[]> {
    const rows = await this.prisma.voucher.findMany({
      where: { businessId },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((v) => this.serializeVoucher(v));
  }

  async createVoucher(
    businessId: string,
    dto: CreateVoucherDto,
  ): Promise<VoucherItem> {
    if (
      dto.discountType === VoucherDiscountType.PERCENTAGE &&
      dto.discountValue > 100
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Percentage discount value cannot exceed 100',
      });
    }

    const startsAt = new Date(dto.startsAt);
    const expiresAt = new Date(dto.expiresAt);
    if (expiresAt <= startsAt) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'expiresAt must be later than startsAt',
      });
    }

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: dto.branchId, businessId, deletedAt: null },
        select: { id: true },
      });
      if (!branch) {
        throw new NotFoundException({
          code: 'RESOURCE_NOT_FOUND',
          message: 'Branch not found in this business',
        });
      }
    }

    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.voucher.findUnique({
      where: { businessId_code: { businessId, code } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'VOUCHER_CODE_EXISTS',
        message: 'A voucher with this code already exists in your business',
      });
    }

    const created = await this.prisma.voucher.create({
      data: {
        businessId,
        branchId: dto.branchId ?? null,
        code,
        title: dto.title,
        description: dto.description ?? null,
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        maxDiscountAmount: dto.maxDiscountAmount ?? null,
        minOrderAmount: dto.minOrderAmount ?? 0,
        usageLimit: dto.usageLimit ?? null,
        startsAt,
        expiresAt,
        isActive: true,
      },
    });

    return this.serializeVoucher(created);
  }

  async setVoucherActive(
    businessId: string,
    voucherId: string,
    isActive: boolean,
  ): Promise<VoucherItem> {
    const existing = await this.prisma.voucher.findFirst({
      where: { id: voucherId, businessId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Voucher not found in this business',
      });
    }

    const updated = await this.prisma.voucher.update({
      where: { id: voucherId },
      data: { isActive },
    });
    return this.serializeVoucher(updated);
  }

  private assertVoucherEligible(
    voucher: {
      id: string;
      branchId: string | null;
      isActive: boolean;
      startsAt: Date;
      expiresAt: Date;
      usageLimit: number | null;
      usedCount: number;
      minOrderAmount: number;
      discountType: string;
      discountValue: number;
      maxDiscountAmount: number | null;
    } | null,
    branchId: string,
    subtotalAmount: number,
  ): number {
    if (!voucher || !voucher.isActive) {
      throw new BadRequestException({
        code: 'VOUCHER_INVALID',
        message: 'Mã giảm giá không tồn tại hoặc đã ngừng áp dụng',
      });
    }

    if (voucher.branchId && voucher.branchId !== branchId) {
      throw new BadRequestException({
        code: 'VOUCHER_BRANCH_MISMATCH',
        message: 'Mã giảm giá không áp dụng cho chi nhánh này',
      });
    }

    const now = new Date();
    if (now < voucher.startsAt || now > voucher.expiresAt) {
      throw new BadRequestException({
        code: 'VOUCHER_EXPIRED',
        message: 'Mã giảm giá chưa đến thời gian hoặc đã hết hạn',
      });
    }

    if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) {
      throw new BadRequestException({
        code: 'VOUCHER_EXHAUSTED',
        message: 'Mã giảm giá đã hết lượt sử dụng',
      });
    }

    if (subtotalAmount < voucher.minOrderAmount) {
      throw new BadRequestException({
        code: 'VOUCHER_MIN_ORDER_NOT_MET',
        message: `Đơn tối thiểu ${voucher.minOrderAmount.toLocaleString('vi-VN')}đ để áp dụng mã này`,
      });
    }

    return calculateVoucherDiscount({
      discountType: voucher.discountType as VoucherDiscountType,
      discountValue: voucher.discountValue,
      maxDiscountAmount: voucher.maxDiscountAmount,
      minOrderAmount: voucher.minOrderAmount,
      subtotalAmount,
    });
  }

  private serializeVoucher(v: {
    id: string;
    businessId: string;
    branchId: string | null;
    code: string;
    title: string;
    description: string | null;
    discountType: string;
    discountValue: number;
    maxDiscountAmount: number | null;
    minOrderAmount: number;
    usageLimit: number | null;
    usedCount: number;
    startsAt: Date;
    expiresAt: Date;
    isActive: boolean;
  }): VoucherItem {
    return {
      id: v.id,
      businessId: v.businessId,
      branchId: v.branchId,
      code: v.code,
      title: v.title,
      description: v.description,
      discountType: v.discountType as VoucherDiscountType,
      discountValue: v.discountValue,
      maxDiscountAmount: v.maxDiscountAmount,
      minOrderAmount: v.minOrderAmount,
      usageLimit: v.usageLimit,
      usedCount: v.usedCount,
      startsAt: v.startsAt.toISOString(),
      expiresAt: v.expiresAt.toISOString(),
      isActive: v.isActive,
    };
  }
}
