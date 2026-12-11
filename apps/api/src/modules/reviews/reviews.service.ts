import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BookingStatus,
  type BranchReviewsSummary,
  BusinessStatus,
  type ReviewItem,
} from '@bookly/shared-types';
import { saveBase64Image } from '../../common/utils/image-upload.util';
import { PrismaService } from '../../database/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import { ReplyReviewDto } from './dto/reply-review.dto';

const REVIEW_SELECT = {
  id: true,
  bookingId: true,
  businessId: true,
  branchId: true,
  staffId: true,
  customerId: true,
  branchRating: true,
  staffRating: true,
  comment: true,
  photoUrls: true,
  photosCount: true,
  ownerReply: true,
  ownerRepliedAt: true,
  createdAt: true,
  branch: { select: { name: true } },
  staff: { select: { displayName: true } },
  customer: { select: { fullName: true } },
} as const;

type ReviewRecord = Prisma.ReviewGetPayload<{ select: typeof REVIEW_SELECT }>;

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async uploadReviewPhoto(
    userId: string,
    dataUrl: string,
  ): Promise<{ url: string }> {
    const url = await saveBase64Image({
      dataUrl,
      subdir: 'reviews',
      prefix: userId.slice(0, 8),
      maxBytes: 2 * 1024 * 1024,
    });
    return { url };
  }

  async createReview(
    customerId: string,
    bookingId: string,
    dto: CreateReviewDto,
  ): Promise<ReviewItem> {
    const booking = await this.prisma.booking.findFirst({
      where: {
        id: bookingId,
        deletedAt: null,
      },
      select: {
        id: true,
        businessId: true,
        branchId: true,
        staffId: true,
        customerId: true,
        status: true,
        review: { select: { id: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Booking not found',
      });
    }

    if (booking.customerId !== customerId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You can only review your own completed bookings',
      });
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException({
        code: 'BOOKING_NOT_COMPLETED',
        message: 'Only completed bookings can be reviewed',
      });
    }

    if (booking.review) {
      throw new ConflictException({
        code: 'REVIEW_ALREADY_EXISTS',
        message: 'You have already reviewed this booking',
      });
    }

    const sanitizedPhotos = (dto.photoUrls ?? [])
      .map((u) => u.trim())
      .filter(Boolean)
      .slice(0, 3);

    const created = await this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          bookingId: booking.id,
          businessId: booking.businessId,
          branchId: booking.branchId,
          staffId: booking.staffId,
          customerId,
          branchRating: dto.branchRating,
          staffRating: dto.staffRating,
          comment: dto.comment && dto.comment.length > 0 ? dto.comment : null,
          photoUrls: sanitizedPhotos,
          photosCount: sanitizedPhotos.length,
        },
        select: REVIEW_SELECT,
      });

      const [branchAgg, businessAgg, staffAgg] = await Promise.all([
        tx.review.aggregate({
          where: { branchId: booking.branchId },
          _avg: { branchRating: true },
          _count: { id: true },
        }),
        tx.review.aggregate({
          where: { businessId: booking.businessId },
          _avg: { branchRating: true },
          _count: { id: true },
        }),
        tx.review.aggregate({
          where: { staffId: booking.staffId },
          _avg: { staffRating: true },
          _count: { id: true },
        }),
      ]);

      await Promise.all([
        tx.branch.update({
          where: { id: booking.branchId },
          data: {
            ratingAvg: branchAgg._avg.branchRating ?? 0,
            reviewCount: branchAgg._count.id,
          },
        }),
        tx.business.update({
          where: { id: booking.businessId },
          data: {
            ratingAvg: businessAgg._avg.branchRating ?? 0,
            reviewCount: businessAgg._count.id,
          },
        }),
        tx.staff.update({
          where: { id: booking.staffId },
          data: {
            ratingAvg: staffAgg._avg.staffRating ?? 0,
            reviewCount: staffAgg._count.id,
          },
        }),
      ]);

      return review;
    });

    return this.serializeReview(created);
  }

  async listBranchReviews(
    branchId: string,
    query: ListReviewsQueryDto,
  ): Promise<{
    summary: BranchReviewsSummary;
    reviews: ReviewItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        deletedAt: null,
        isActive: true,
        business: {
          deletedAt: null,
          status: BusinessStatus.ACTIVE,
        },
      },
      select: {
        id: true,
        ratingAvg: true,
        reviewCount: true,
      },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Branch not found',
      });
    }

    const where: Prisma.ReviewWhereInput = {
      branchId,
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(query.withPhotos ? { photosCount: { gt: 0 } } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [rows, total, grouped, photosCount] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: REVIEW_SELECT,
      }),
      this.prisma.review.count({ where }),
      this.prisma.review.groupBy({
        by: ['branchRating'],
        where: { branchId },
        _count: { id: true },
        orderBy: { branchRating: 'asc' },
      }),
      this.prisma.review.count({
        where: { branchId, photosCount: { gt: 0 } },
      }),
    ]);

    const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    for (const g of grouped) {
      const star = g.branchRating as 1 | 2 | 3 | 4 | 5;
      if (star >= 1 && star <= 5 && g._count && typeof g._count !== 'boolean') {
        breakdown[star] = g._count.id ?? 0;
      }
    }

    return {
      summary: {
        ratingAvg: Number(branch.ratingAvg),
        reviewCount: branch.reviewCount,
        photosCount,
        breakdown,
      },
      reviews: rows.map((r) => this.serializeReview(r)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async listBusinessReviews(businessId: string, query: ListReviewsQueryDto) {
    const where: Prisma.ReviewWhereInput = {
      businessId,
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(query.unansweredOnly ? { ownerReply: null } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: REVIEW_SELECT,
      }),
      this.prisma.review.count({ where }),
    ]);

    return {
      items: rows.map((r) => this.serializeReview(r)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async replyToReview(
    businessId: string,
    reviewId: string,
    dto: ReplyReviewDto,
  ): Promise<ReviewItem> {
    const existing = await this.prisma.review.findFirst({
      where: {
        id: reviewId,
        businessId,
      },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Review not found in this business',
      });
    }

    const updated = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        ownerReply: dto.reply,
        ownerRepliedAt: new Date(),
      },
      select: REVIEW_SELECT,
    });

    return this.serializeReview(updated);
  }

  private serializeReview(record: ReviewRecord): ReviewItem {
    return {
      id: record.id,
      bookingId: record.bookingId,
      businessId: record.businessId,
      branchId: record.branchId,
      branchName: record.branch.name,
      staffId: record.staffId,
      staffName: record.staff.displayName,
      customerId: record.customerId,
      customerName: record.customer.fullName,
      branchRating: record.branchRating,
      staffRating: record.staffRating,
      comment: record.comment,
      photoUrls: Array.isArray(record.photoUrls)
        ? record.photoUrls.filter((u): u is string => typeof u === 'string')
        : [],
      ownerReply: record.ownerReply,
      ownerRepliedAt: record.ownerRepliedAt
        ? record.ownerRepliedAt.toISOString()
        : null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
