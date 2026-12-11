import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import {
  BookingStatus,
  type BusinessCustomerDetail,
  type BusinessCustomerSegment,
  type BusinessCustomerSummary,
  BusinessMemberRole,
  BusinessStatus,
  PaymentMethod,
  PaymentStatus,
} from '@bookly/shared-types';
import { randomBytes } from 'node:crypto';
import type { PaginatedResult } from '../../common/interceptors/response-transform.interceptor';
import { PrismaService } from '../../database/prisma.service';
import type { RequestBusinessMembership } from '../auth/types/authenticated-user.type';
import { LoyaltyService } from '../loyalty/loyalty.service';
import {
  AvailabilityService,
  type StaffDayAvailability,
} from '../schedules/availability.service';
import { VouchersService } from '../vouchers/vouchers.service';
import { isIntervalContained } from '../schedules/utils/interval.helper';
import {
  getLocalDateParts,
  localDateMinuteToUtc,
} from '../schedules/utils/timezone.helper';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { CompleteBookingDto } from './dto/complete-booking.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { ListBusinessBookingsQueryDto } from './dto/list-business-bookings-query.dto';
import { ListMyBookingsQueryDto } from './dto/list-my-bookings-query.dto';
import { RejectBookingDto } from './dto/reject-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';
import { UpdateInternalNoteDto } from './dto/update-internal-note.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';
import {
  assertCustomerCancellationAllowed,
  assertNoShowAllowed,
  assertStartServiceAllowed,
  assertValidBookingTransition,
} from './utils/booking-state-machine.helper';
import {
  BOOKING_EVENTS,
  type BookingDomainEventPayload,
} from './events/booking.events';

const BOOKING_DETAIL_INCLUDE = {
  branch: {
    select: {
      id: true,
      name: true,
      addressLine: true,
      district: true,
      city: true,
      phone: true,
      timezone: true,
      cancellationDeadlineMinutes: true,
    },
  },
  staff: {
    select: {
      id: true,
      displayName: true,
      title: true,
      avatarUrl: true,
    },
  },
  customer: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
    },
  },
  items: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      serviceId: true,
      serviceNameSnapshot: true,
      durationMinutesSnapshot: true,
      unitPriceSnapshot: true,
      sortOrder: true,
    },
  },
  statusHistories: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      changedBy: true,
      reason: true,
      createdAt: true,
    },
  },
  review: {
    select: {
      id: true,
      branchRating: true,
      staffRating: true,
      comment: true,
      photoUrls: true,
      ownerReply: true,
      ownerRepliedAt: true,
      createdAt: true,
    },
  },
} as const;

type BookingWithDetail = Prisma.BookingGetPayload<{
  include: typeof BOOKING_DETAIL_INCLUDE;
}>;

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly availabilityService: AvailabilityService,
    private readonly eventEmitter: EventEmitter2,
    private readonly vouchersService: VouchersService,
    private readonly loyaltyService: LoyaltyService,
  ) {}

  // ============================================================================
  // Safe Booking Creation (3-Layer Anti-Double-Booking Defense)
  // ============================================================================

  async createBooking(
    customerId: string,
    dto: CreateBookingDto,
    rawIdempotencyKey?: string,
  ) {
    const idempotencyKey = this.normalizeIdempotencyKey(rawIdempotencyKey);

    // Validate unique serviceIds
    const uniqueServiceIds = new Set(dto.serviceIds);
    if (uniqueServiceIds.size !== dto.serviceIds.length) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Duplicate serviceIds are not allowed in a booking',
      });
    }

    const startAt = new Date(dto.startAt);
    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid startAt ISO-8601 date string',
      });
    }

    // Layer 1 (Fast Path): Idempotency replay returns existing booking safely
    if (idempotencyKey) {
      const existing = await this.findByIdempotencyKey(
        this.prisma,
        customerId,
        idempotencyKey,
      );
      if (existing) {
        return this.serializeBooking(existing, false);
      }
    }

    const requestedStaffId = dto.staffId ?? undefined;
    const isAnyStaffRequested = !requestedStaffId;

    try {
      let isIdempotentReplay = false;
      const created = await this.prisma.$transaction(
        async (tx) => {
          // Layer 2: Acquire PostgreSQL transaction-scoped advisory lock
          // Automatically released on COMMIT or ROLLBACK — prevents phantom-read race conditions
          const lockKey = requestedStaffId
            ? `booking:staff:${requestedStaffId}`
            : `booking:branch:${dto.branchId}`;
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

          // Re-check idempotency inside lock (handles simultaneous duplicate retries)
          if (idempotencyKey) {
            const existingInTx = await this.findByIdempotencyKey(
              tx,
              customerId,
              idempotencyKey,
            );
            if (existingInTx) {
              isIdempotentReplay = true;
              return existingInTx;
            }
          }

          // 1. Load & validate Branch + Business
          const branch = await tx.branch.findFirst({
            where: {
              id: dto.branchId,
              deletedAt: null,
              isActive: true,
              business: { deletedAt: null, status: BusinessStatus.ACTIVE },
            },
            select: {
              id: true,
              businessId: true,
              timezone: true,
              currency: true,
              defaultBufferMinutes: true,
              minAdvanceBookingMinutes: true,
              maxAdvanceBookingDays: true,
              autoConfirmBookings: true,
            },
          });

          if (!branch) {
            throw new NotFoundException({
              code: 'RESOURCE_NOT_FOUND',
              message: 'Branch not found',
            });
          }

          // 2. Validate booking window (min advance & max advance)
          const now = new Date();
          this.assertBookingWindow(startAt, branch, now);

          // 3. Validate all services exist, are active, and enabled in branch_services
          const resolvedServices =
            await this.availabilityService.resolveBranchServicesOrThrow(
              tx,
              branch.id,
              branch.businessId,
              dto.serviceIds,
            );

          const bufferAfterMinutes =
            this.availabilityService.computeBookingBuffer(
              resolvedServices,
              branch.defaultBufferMinutes,
            );

          // If specific staff requested, verify staff belongs to branch and can perform ALL services
          if (requestedStaffId) {
            await this.assertStaffQualifiedForBranchServices(
              tx,
              branch.id,
              requestedStaffId,
              dto.serviceIds,
            );
          }

          // 4. Compute authoritative availability inside the locked transaction
          const localDate = getLocalDateParts(startAt, branch.timezone).dateStr;
          const staffAvailabilities =
            await this.availabilityService.computeCandidateStaffAvailability(
              tx,
              {
                branch,
                dateStr: localDate,
                resolvedServices,
                bufferAfterMinutes,
                staffId: requestedStaffId,
                now,
              },
            );

          if (staffAvailabilities.length === 0) {
            throw new UnprocessableEntityException({
              code: 'OUTSIDE_WORKING_HOURS',
              message:
                'No staff or branch working schedule is open at the requested time',
            });
          }

          // 5. Pick staff (specific or fair load-balanced any-staff)
          const chosen = await this.selectAvailableStaffOrThrow(
            tx,
            staffAvailabilities,
            startAt,
            localDate,
            branch.timezone,
          );

          const endAt = new Date(
            startAt.getTime() + chosen.totalDurationMinutes * 60_000,
          );
          const occupiedEndAt = new Date(
            endAt.getTime() + bufferAfterMinutes * 60_000,
          );
          const initialStatus = branch.autoConfirmBookings
            ? BookingStatus.CONFIRMED
            : BookingStatus.PENDING;

          // 5b. Apply Service Package (1 session) OR promotional voucher atomically
          const subtotalPriceAmount = chosen.totalPriceAmount;
          let discountAmount = 0;
          let voucherId: string | null = null;
          let voucherCodeSnapshot: string | null = null;
          let customerPackageId: string | null = null;
          let packageNameSnapshot: string | null = null;
          let initialPaymentStatus: PaymentStatus = PaymentStatus.UNPAID;

          const hasVoucher = Boolean(
            dto.voucherCode && dto.voucherCode.trim().length > 0,
          );
          const hasPackage = Boolean(dto.customerPackageId);

          if (hasVoucher && hasPackage) {
            throw new BadRequestException({
              code: 'VALIDATION_ERROR',
              message:
                'Không thể áp dụng đồng thời gói liệu trình và mã giảm giá.',
            });
          }

          if (hasPackage && dto.customerPackageId) {
            const pkg = await tx.customerPackage.findFirst({
              where: {
                id: dto.customerPackageId,
                userId: customerId,
                businessId: branch.businessId,
              },
            });
            if (!pkg) {
              throw new NotFoundException({
                code: 'PACKAGE_NOT_FOUND',
                message: 'Không tìm thấy gói dịch vụ áp dụng cho cửa hàng này.',
              });
            }
            if (
              pkg.status !== 'ACTIVE' ||
              pkg.remainingSessions <= 0 ||
              pkg.expiresAt <= now
            ) {
              throw new UnprocessableEntityException({
                code: 'PACKAGE_UNUSABLE',
                message: 'Gói dịch vụ đã hết lượt hoặc hết hạn sử dụng.',
              });
            }

            const nextRemaining = pkg.remainingSessions - 1;
            const consumed = await tx.customerPackage.updateMany({
              where: {
                id: pkg.id,
                userId: customerId,
                status: 'ACTIVE',
                remainingSessions: { gt: 0 },
                expiresAt: { gt: now },
              },
              data: {
                usedSessions: { increment: 1 },
                remainingSessions: { decrement: 1 },
                ...(nextRemaining === 0 ? { status: 'EXHAUSTED' } : {}),
              },
            });
            if (consumed.count === 0) {
              throw new ConflictException({
                code: 'PACKAGE_UNUSABLE',
                message: 'Gói dịch vụ vừa hết lượt, vui lòng kiểm tra lại.',
              });
            }

            customerPackageId = pkg.id;
            packageNameSnapshot = pkg.packageNameSnapshot;
            discountAmount = subtotalPriceAmount;
            initialPaymentStatus = PaymentStatus.PAID;
          } else if (hasVoucher && dto.voucherCode) {
            const applied =
              await this.vouchersService.consumeVoucherInTransaction(tx, {
                businessId: branch.businessId,
                branchId: branch.id,
                code: dto.voucherCode,
                subtotalAmount: subtotalPriceAmount,
              });
            voucherId = applied.voucherId;
            voucherCodeSnapshot = applied.code;
            discountAmount = applied.discountAmount;
          }

          const finalPriceAmount = Math.max(
            0,
            subtotalPriceAmount - discountAmount,
          );

          // 6. Persist Booking + Snapshot Items + Initial Status History atomically
          // Layer 3 (PostgreSQL Exclusion Constraint bookings_no_overlapping_staff_slot)
          // enforces mathematical non-overlap even if any lock were bypassed.
          const booking = await tx.booking.create({
            data: {
              bookingCode: this.generateBookingCode(localDate),
              businessId: branch.businessId,
              branchId: branch.id,
              customerId,
              staffId: chosen.staffId,
              isAnyStaffRequested,
              status: initialStatus,
              startAt,
              endAt,
              occupiedEndAt,
              totalDurationMinutes: chosen.totalDurationMinutes,
              bufferAfterMinutes,
              subtotalPriceAmount,
              discountAmount,
              totalPriceAmount: finalPriceAmount,
              voucherId,
              voucherCodeSnapshot,
              customerPackageId,
              packageNameSnapshot,
              bookedForName: dto.bookedForName?.trim() || null,
              bookedForPhone: dto.bookedForPhone?.trim() || null,
              currency: branch.currency,
              paymentMethod: PaymentMethod.PAY_AT_STORE,
              paymentStatus: initialPaymentStatus,
              customerNote: dto.customerNote ?? null,
              idempotencyKey,
              items: {
                create: chosen.itemSnapshots.map((item, idx) => ({
                  serviceId: item.serviceId,
                  serviceNameSnapshot: item.serviceName,
                  durationMinutesSnapshot: item.durationMinutes,
                  unitPriceSnapshot: item.unitPrice,
                  sortOrder: idx,
                })),
              },
              statusHistories: {
                create: {
                  fromStatus: null,
                  toStatus: initialStatus,
                  changedBy: customerId,
                  reason: isAnyStaffRequested
                    ? 'Booking created (any available staff assigned)'
                    : 'Booking created',
                },
              },
            },
            include: BOOKING_DETAIL_INCLUDE,
          });

          return booking;
        },
        { timeout: 10_000 },
      );

      if (!isIdempotentReplay) {
        await this.emitBookingEvent(BOOKING_EVENTS.CREATED, created, {
          actorUserId: customerId,
          actedByShop: false,
        });
      }

      return this.serializeBooking(created, false);
    } catch (error) {
      // Handle idempotency unique collision from simultaneous identical retries
      if (
        idempotencyKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.findByIdempotencyKey(
          this.prisma,
          customerId,
          idempotencyKey,
        );
        if (existing) {
          return this.serializeBooking(existing, false);
        }
      }

      // Layer 3: PostgreSQL Exclusion Constraint violation (23P01)
      if (this.isExclusionConstraintError(error)) {
        throw new ConflictException({
          code: 'BOOKING_SLOT_UNAVAILABLE',
          message:
            'Khung giờ bạn chọn vừa có người đặt. Vui lòng chọn khung giờ khác.',
        });
      }

      throw error;
    }
  }

  // ============================================================================
  // Customer & Business Queries
  // ============================================================================

  async listMyBookings(
    customerId: string,
    query: ListMyBookingsQueryDto,
  ): Promise<PaginatedResult<unknown>> {
    const now = new Date();
    const where: Prisma.BookingWhereInput = {
      customerId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.scope === 'upcoming'
        ? {
            startAt: { gte: now },
            status: {
              in: [
                BookingStatus.PENDING,
                BookingStatus.CONFIRMED,
                BookingStatus.IN_PROGRESS,
              ],
            },
          }
        : {}),
      ...(query.scope === 'past'
        ? {
            OR: [
              { startAt: { lt: now } },
              {
                status: {
                  in: [
                    BookingStatus.COMPLETED,
                    BookingStatus.CANCELLED,
                    BookingStatus.REJECTED,
                    BookingStatus.NO_SHOW,
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const orderDirection = query.scope === 'upcoming' ? 'asc' : 'desc';

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        orderBy: { startAt: orderDirection },
        skip,
        take: query.limit,
        include: BOOKING_DETAIL_INCLUDE,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      items: rows.map((row) => this.serializeBooking(row, false)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async listBusinessBookings(
    businessId: string,
    query: ListBusinessBookingsQueryDto,
    membership?: RequestBusinessMembership,
  ): Promise<PaginatedResult<unknown>> {
    let effectiveBranchId = query.branchId;

    if (membership?.role === BusinessMemberRole.STAFF && membership.branchId) {
      if (query.branchId && query.branchId !== membership.branchId) {
        throw new ForbiddenException({
          code: 'TENANT_ACCESS_DENIED',
          message: 'You do not have access to bookings in this branch',
        });
      }
      effectiveBranchId = membership.branchId;
    }

    const where: Prisma.BookingWhereInput = {
      businessId,
      deletedAt: null,
      ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            startAt: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { bookingCode: { contains: query.search, mode: 'insensitive' } },
              {
                bookedForName: { contains: query.search, mode: 'insensitive' },
              },
              {
                bookedForPhone: { contains: query.search, mode: 'insensitive' },
              },
              {
                customer: {
                  fullName: { contains: query.search, mode: 'insensitive' },
                },
              },
              {
                customer: {
                  phone: { contains: query.search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        orderBy: { startAt: query.sortOrder },
        skip,
        take: query.limit,
        include: BOOKING_DETAIL_INCLUDE,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      items: rows.map((row) => this.serializeBooking(row, true)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getBookingDetail(bookingId: string, actorUserId: string) {
    const { booking, isShopActor } = await this.loadBookingWithAccessCheck(
      bookingId,
      actorUserId,
    );

    return this.serializeBooking(booking, isShopActor);
  }

  // ============================================================================
  // State Machine Transitions & Atomic Reschedule
  // ============================================================================

  async cancelBooking(
    bookingId: string,
    actorUserId: string,
    dto: CancelBookingDto,
  ) {
    const { booking, isShopActor } = await this.loadBookingWithAccessCheck(
      bookingId,
      actorUserId,
    );

    const currentStatus = booking.status as BookingStatus;

    if (isShopActor) {
      assertValidBookingTransition(currentStatus, BookingStatus.CANCELLED);
      if (!dto.reason || dto.reason.trim().length < 3) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Cancellation reason (min 3 characters) is required for shop staff',
        });
      }
    } else {
      assertCustomerCancellationAllowed({
        status: currentStatus,
        startAt: booking.startAt,
        cancellationDeadlineMinutes: booking.branch.cancellationDeadlineMinutes,
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (booking.customerPackageId) {
        const pkg = await tx.customerPackage.findUnique({
          where: { id: booking.customerPackageId },
        });
        if (pkg && pkg.usedSessions > 0) {
          await tx.customerPackage.update({
            where: { id: pkg.id },
            data: {
              usedSessions: { decrement: 1 },
              remainingSessions: { increment: 1 },
              status: pkg.expiresAt > new Date() ? 'ACTIVE' : 'EXPIRED',
            },
          });
        }
      }

      return tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CANCELLED,
          cancellationReason: dto.reason?.trim() ?? null,
          cancelledBy: actorUserId,
          cancelledAt: new Date(),
          statusHistories: {
            create: {
              fromStatus: currentStatus,
              toStatus: BookingStatus.CANCELLED,
              changedBy: actorUserId,
              reason: dto.reason?.trim() ?? 'Cancelled by customer',
            },
          },
        },
        include: BOOKING_DETAIL_INCLUDE,
      });
    });

    await this.emitBookingEvent(BOOKING_EVENTS.CANCELLED, updated, {
      actorUserId,
      actedByShop: isShopActor,
      reason: dto.reason?.trim() ?? null,
    });

    return this.serializeBooking(updated, isShopActor);
  }

  async rescheduleBooking(
    bookingId: string,
    actorUserId: string,
    dto: RescheduleBookingDto,
  ) {
    const { booking, isShopActor } = await this.loadBookingWithAccessCheck(
      bookingId,
      actorUserId,
    );

    const currentStatus = booking.status as BookingStatus;
    if (
      currentStatus !== BookingStatus.PENDING &&
      currentStatus !== BookingStatus.CONFIRMED
    ) {
      throw new ConflictException({
        code: 'INVALID_BOOKING_TRANSITION',
        message: `Only PENDING or CONFIRMED bookings can be rescheduled (current: ${currentStatus})`,
      });
    }

    if (!isShopActor) {
      // Customer reschedule respects the same advance notice deadline as cancellation
      assertCustomerCancellationAllowed({
        status: currentStatus,
        startAt: booking.startAt,
        cancellationDeadlineMinutes: booking.branch.cancellationDeadlineMinutes,
      });
    }

    const newStartAt = new Date(dto.startAt);
    if (Number.isNaN(newStartAt.getTime())) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid startAt ISO-8601 date string',
      });
    }

    const targetStaffId = dto.staffId ?? booking.staffId;
    const serviceIds = booking.items.map((item) => item.serviceId);

    try {
      const updated = await this.prisma.$transaction(
        async (tx) => {
          // Lock involved staff IDs in deterministic lexicographical order to prevent deadlocks
          const lockIds = Array.from(
            new Set([booking.staffId, targetStaffId]),
          ).sort();
          for (const staffLockId of lockIds) {
            const key = `booking:staff:${staffLockId}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
          }

          const branch = await tx.branch.findUniqueOrThrow({
            where: { id: booking.branchId },
            select: {
              id: true,
              businessId: true,
              timezone: true,
              defaultBufferMinutes: true,
              minAdvanceBookingMinutes: true,
              maxAdvanceBookingDays: true,
            },
          });

          const now = new Date();
          this.assertBookingWindow(newStartAt, branch, now);

          await this.assertStaffQualifiedForBranchServices(
            tx,
            branch.id,
            targetStaffId,
            serviceIds,
          );

          const resolvedServices =
            await this.availabilityService.resolveBranchServicesOrThrow(
              tx,
              branch.id,
              branch.businessId,
              serviceIds,
            );

          const localDate = getLocalDateParts(
            newStartAt,
            branch.timezone,
          ).dateStr;

          const staffAvailabilities =
            await this.availabilityService.computeCandidateStaffAvailability(
              tx,
              {
                branch,
                dateStr: localDate,
                resolvedServices,
                bufferAfterMinutes: booking.bufferAfterMinutes,
                staffId: targetStaffId,
                excludeBookingId: booking.id,
                now,
              },
            );

          if (staffAvailabilities.length === 0) {
            throw new UnprocessableEntityException({
              code: 'OUTSIDE_WORKING_HOURS',
              message:
                'Staff or branch is not working at the requested new time',
            });
          }

          const staffAvail = staffAvailabilities[0];
          const newEndAt = new Date(
            newStartAt.getTime() + booking.totalDurationMinutes * 60_000,
          );
          const newOccupiedEndAt = new Date(
            newEndAt.getTime() + booking.bufferAfterMinutes * 60_000,
          );
          const requestedInterval = {
            startMs: newStartAt.getTime(),
            endMs: newOccupiedEndAt.getTime(),
          };

          if (
            !isIntervalContained(
              staffAvail.workingFreeIntervals,
              requestedInterval,
            )
          ) {
            throw new UnprocessableEntityException({
              code: 'OUTSIDE_WORKING_HOURS',
              message:
                'Requested new time falls outside working hours or overlaps a break/time-off',
            });
          }

          if (
            !isIntervalContained(
              staffAvail.bookableFreeIntervals,
              requestedInterval,
            )
          ) {
            throw new ConflictException({
              code: 'BOOKING_SLOT_UNAVAILABLE',
              message:
                'Khung giờ mới đã có người đặt. Lịch hẹn cũ của bạn vẫn được giữ nguyên.',
            });
          }

          return tx.booking.update({
            where: { id: booking.id },
            data: {
              staffId: targetStaffId,
              startAt: newStartAt,
              endAt: newEndAt,
              occupiedEndAt: newOccupiedEndAt,
              statusHistories: {
                create: {
                  fromStatus: currentStatus,
                  toStatus: currentStatus,
                  changedBy: actorUserId,
                  reason:
                    dto.reason?.trim() ||
                    `Rescheduled from ${booking.startAt.toISOString()} to ${newStartAt.toISOString()}`,
                },
              },
            },
            include: BOOKING_DETAIL_INCLUDE,
          });
        },
        { timeout: 10_000 },
      );

      await this.emitBookingEvent(BOOKING_EVENTS.RESCHEDULED, updated, {
        actorUserId,
        actedByShop: isShopActor,
        reason: dto.reason?.trim() ?? null,
      });

      return this.serializeBooking(updated, isShopActor);
    } catch (error) {
      if (this.isExclusionConstraintError(error)) {
        throw new ConflictException({
          code: 'BOOKING_SLOT_UNAVAILABLE',
          message:
            'Khung giờ mới đã có người đặt. Lịch hẹn cũ của bạn vẫn được giữ nguyên.',
        });
      }
      throw error;
    }
  }

  async confirmBooking(bookingId: string, actorUserId: string) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);
    const currentStatus = booking.status as BookingStatus;
    assertValidBookingTransition(currentStatus, BookingStatus.CONFIRMED);

    if (booking.endAt.getTime() <= Date.now()) {
      throw new UnprocessableEntityException({
        code: 'BOOKING_EXPIRED',
        message: 'Cannot confirm a booking whose end time has already passed',
      });
    }

    const confirmed = await this.transitionBookingStatus(
      booking.id,
      currentStatus,
      BookingStatus.CONFIRMED,
      actorUserId,
      'Confirmed by shop',
    );
    return confirmed;
  }

  async rejectBooking(
    bookingId: string,
    actorUserId: string,
    dto: RejectBookingDto,
  ) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);
    const currentStatus = booking.status as BookingStatus;
    assertValidBookingTransition(currentStatus, BookingStatus.REJECTED);

    const updated = await this.prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.REJECTED,
        cancellationReason: dto.reason,
        cancelledBy: actorUserId,
        cancelledAt: new Date(),
        statusHistories: {
          create: {
            fromStatus: currentStatus,
            toStatus: BookingStatus.REJECTED,
            changedBy: actorUserId,
            reason: dto.reason,
          },
        },
      },
      include: BOOKING_DETAIL_INCLUDE,
    });

    await this.emitBookingEvent(BOOKING_EVENTS.REJECTED, updated, {
      actorUserId,
      actedByShop: true,
      reason: dto.reason,
    });

    return this.serializeBooking(updated, true);
  }

  async startBooking(bookingId: string, actorUserId: string) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);
    const currentStatus = booking.status as BookingStatus;
    assertStartServiceAllowed({
      status: currentStatus,
      startAt: booking.startAt,
    });

    return this.transitionBookingStatus(
      booking.id,
      currentStatus,
      BookingStatus.IN_PROGRESS,
      actorUserId,
      'Service started',
    );
  }

  async completeBooking(
    bookingId: string,
    actorUserId: string,
    dto: CompleteBookingDto,
  ) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);
    const currentStatus = booking.status as BookingStatus;
    assertValidBookingTransition(currentStatus, BookingStatus.COMPLETED);

    const updated = await this.prisma.$transaction(async (tx) => {
      const completed = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.COMPLETED,
          ...(dto.paymentStatus ? { paymentStatus: dto.paymentStatus } : {}),
          ...(dto.internalNote !== undefined
            ? { internalNote: dto.internalNote }
            : {}),
          statusHistories: {
            create: {
              fromStatus: currentStatus,
              toStatus: BookingStatus.COMPLETED,
              changedBy: actorUserId,
              reason: 'Completed by shop',
            },
          },
        },
        include: BOOKING_DETAIL_INCLUDE,
      });

      await this.loyaltyService.awardForCompletedBooking(tx, {
        userId: completed.customerId,
        businessId: completed.businessId,
        bookingId: completed.id,
        bookingCode: completed.bookingCode,
        branchName: completed.branch.name,
        totalPriceAmount: completed.totalPriceAmount,
      });

      return completed;
    });

    return this.serializeBooking(updated, true);
  }

  async checkInByCode(
    businessId: string,
    actorUserId: string,
    bookingCode: string,
    membership?: RequestBusinessMembership,
  ) {
    const normalized = bookingCode.trim().toUpperCase();
    const booking = await this.prisma.booking.findFirst({
      where: {
        businessId,
        bookingCode: normalized,
        deletedAt: null,
      },
      include: BOOKING_DETAIL_INCLUDE,
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: `Không tìm thấy lịch hẹn với mã ${normalized} tại cửa hàng này`,
      });
    }

    if (
      membership?.role === BusinessMemberRole.STAFF &&
      membership.branchId &&
      booking.branchId !== membership.branchId
    ) {
      throw new ForbiddenException({
        code: 'TENANT_ACCESS_DENIED',
        message: 'Lịch hẹn này thuộc chi nhánh khác',
      });
    }

    const currentStatus = booking.status as BookingStatus;
    if (currentStatus === BookingStatus.IN_PROGRESS && booking.checkedInAt) {
      return this.serializeBooking(booking, true);
    }

    if (
      currentStatus !== BookingStatus.CONFIRMED &&
      currentStatus !== BookingStatus.PENDING
    ) {
      throw new BadRequestException({
        code: 'INVALID_BOOKING_TRANSITION',
        message: `Không thể check-in lịch hẹn ở trạng thái ${currentStatus}`,
      });
    }

    const now = new Date();
    const updated = await this.prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.IN_PROGRESS,
        checkedInAt: now,
        statusHistories: {
          create: {
            fromStatus: currentStatus,
            toStatus: BookingStatus.IN_PROGRESS,
            changedBy: actorUserId,
            reason: 'QR Check-in at store',
          },
        },
      },
      include: BOOKING_DETAIL_INCLUDE,
    });

    return this.serializeBooking(updated, true);
  }

  async markNoShow(bookingId: string, actorUserId: string) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);
    const currentStatus = booking.status as BookingStatus;
    assertNoShowAllowed({
      status: currentStatus,
      startAt: booking.startAt,
    });

    return this.transitionBookingStatus(
      booking.id,
      currentStatus,
      BookingStatus.NO_SHOW,
      actorUserId,
      'Marked as no-show',
    );
  }

  async updatePaymentStatus(
    bookingId: string,
    actorUserId: string,
    dto: UpdatePaymentStatusDto,
  ) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);

    const updated = await this.prisma.booking.update({
      where: { id: booking.id },
      data: { paymentStatus: dto.paymentStatus },
      include: BOOKING_DETAIL_INCLUDE,
    });

    return this.serializeBooking(updated, true);
  }

  async updateInternalNote(
    bookingId: string,
    actorUserId: string,
    dto: UpdateInternalNoteDto,
  ) {
    const booking = await this.loadBookingForShopActor(bookingId, actorUserId);
    const trimmed = dto.internalNote?.trim();

    const updated = await this.prisma.booking.update({
      where: { id: booking.id },
      data: { internalNote: trimmed ? trimmed : null },
      include: BOOKING_DETAIL_INCLUDE,
    });

    return this.serializeBooking(updated, true);
  }

  async listBusinessCustomers(
    businessId: string,
    filters?: { search?: string; segment?: string },
  ): Promise<BusinessCustomerSummary[]> {
    const [bookings, loyaltyAccounts] = await Promise.all([
      this.prisma.booking.findMany({
        where: { businessId, deletedAt: null },
        select: {
          customerId: true,
          status: true,
          totalPriceAmount: true,
          startAt: true,
          customer: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              avatarUrl: true,
              hairType: true,
              styleNote: true,
              allergyNote: true,
            },
          },
        },
        orderBy: { startAt: 'desc' },
      }),
      this.prisma.loyaltyAccount.findMany({
        where: { businessId },
        select: {
          userId: true,
          stampsCount: true,
          lifetimeStamps: true,
        },
      }),
    ]);

    const loyaltyMap = new Map(
      loyaltyAccounts.map((acc) => [acc.userId, acc] as const),
    );

    const customerMap = new Map<
      string,
      {
        customer: (typeof bookings)[number]['customer'];
        totalBookings: number;
        completedBookings: number;
        cancelledBookings: number;
        noShowBookings: number;
        totalSpentAmount: number;
        lastVisitAt: Date | null;
      }
    >();

    for (const row of bookings) {
      let entry = customerMap.get(row.customerId);
      if (!entry) {
        entry = {
          customer: row.customer,
          totalBookings: 0,
          completedBookings: 0,
          cancelledBookings: 0,
          noShowBookings: 0,
          totalSpentAmount: 0,
          lastVisitAt: null,
        };
        customerMap.set(row.customerId, entry);
      }

      entry.totalBookings += 1;
      if (row.status === BookingStatus.COMPLETED) {
        entry.completedBookings += 1;
        entry.totalSpentAmount += row.totalPriceAmount;
      } else if (row.status === BookingStatus.CANCELLED) {
        entry.cancelledBookings += 1;
      } else if (row.status === BookingStatus.NO_SHOW) {
        entry.noShowBookings += 1;
      }

      if (!entry.lastVisitAt || row.startAt > entry.lastVisitAt) {
        entry.lastVisitAt = row.startAt;
      }
    }

    const computeSegment = (e: {
      completedBookings: number;
      totalSpentAmount: number;
      cancelledBookings: number;
      noShowBookings: number;
    }): BusinessCustomerSegment => {
      if (e.noShowBookings >= 2 || (e.cancelledBookings >= 3 && e.completedBookings === 0)) {
        return 'AT_RISK';
      }
      if (e.completedBookings >= 4 || e.totalSpentAmount >= 600_000) {
        return 'VIP';
      }
      if (e.completedBookings >= 2) {
        return 'RETURNING';
      }
      return 'NEW';
    };

    const searchNorm = filters?.search?.trim().toLowerCase() ?? '';
    const segmentFilter = filters?.segment?.trim().toUpperCase() ?? '';

    const summaries: BusinessCustomerSummary[] = Array.from(
      customerMap.values(),
    )
      .map((e) => {
        const loyalty = loyaltyMap.get(e.customer.id);
        return {
          customerId: e.customer.id,
          fullName: e.customer.fullName,
          email: e.customer.email,
          phone: e.customer.phone,
          avatarUrl: e.customer.avatarUrl,
          hairType: e.customer.hairType,
          styleNote: e.customer.styleNote,
          allergyNote: e.customer.allergyNote,
          totalBookings: e.totalBookings,
          completedBookings: e.completedBookings,
          cancelledBookings: e.cancelledBookings,
          noShowBookings: e.noShowBookings,
          totalSpentAmount: e.totalSpentAmount,
          lastVisitAt: e.lastVisitAt ? e.lastVisitAt.toISOString() : null,
          stampsCount: loyalty?.stampsCount ?? 0,
          lifetimeStamps: loyalty?.lifetimeStamps ?? 0,
          segment: computeSegment(e),
        };
      })
      .filter((item) => {
        if (segmentFilter && item.segment !== segmentFilter) {
          return false;
        }
        if (searchNorm) {
          const hay =
            `${item.fullName} ${item.email} ${item.phone ?? ''}`.toLowerCase();
          return hay.includes(searchNorm);
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.totalSpentAmount - a.totalSpentAmount ||
          b.totalBookings - a.totalBookings,
      );

    return summaries;
  }

  async getBusinessCustomerDetail(
    businessId: string,
    customerId: string,
  ): Promise<BusinessCustomerDetail> {
    const [bookings, loyaltyAccount] = await Promise.all([
      this.prisma.booking.findMany({
        where: { businessId, customerId, deletedAt: null },
        orderBy: { startAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              avatarUrl: true,
              hairType: true,
              styleNote: true,
              allergyNote: true,
            },
          },
          branch: { select: { name: true } },
          staff: { select: { displayName: true } },
          items: {
            orderBy: { sortOrder: 'asc' },
            select: { serviceNameSnapshot: true },
          },
        },
      }),
      this.prisma.loyaltyAccount.findUnique({
        where: { userId_businessId: { userId: customerId, businessId } },
        include: {
          transactions: {
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: {
              id: true,
              stampsDelta: true,
              pointsDelta: true,
              reason: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    if (bookings.length === 0) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy lịch sử khách hàng tại cửa hàng này',
      });
    }

    const customer = bookings[0].customer;
    let completedBookings = 0;
    let cancelledBookings = 0;
    let noShowBookings = 0;
    let totalSpentAmount = 0;

    for (const row of bookings) {
      if (row.status === BookingStatus.COMPLETED) {
        completedBookings += 1;
        totalSpentAmount += row.totalPriceAmount;
      } else if (row.status === BookingStatus.CANCELLED) {
        cancelledBookings += 1;
      } else if (row.status === BookingStatus.NO_SHOW) {
        noShowBookings += 1;
      }
    }

    const segment: BusinessCustomerSegment =
      noShowBookings >= 2 || (cancelledBookings >= 3 && completedBookings === 0)
        ? 'AT_RISK'
        : completedBookings >= 4 || totalSpentAmount >= 600_000
          ? 'VIP'
          : completedBookings >= 2
            ? 'RETURNING'
            : 'NEW';

    return {
      customerId: customer.id,
      fullName: customer.fullName,
      email: customer.email,
      phone: customer.phone,
      avatarUrl: customer.avatarUrl,
      hairType: customer.hairType,
      styleNote: customer.styleNote,
      allergyNote: customer.allergyNote,
      totalBookings: bookings.length,
      completedBookings,
      cancelledBookings,
      noShowBookings,
      totalSpentAmount,
      lastVisitAt: bookings[0]?.startAt.toISOString() ?? null,
      stampsCount: loyaltyAccount?.stampsCount ?? 0,
      lifetimeStamps: loyaltyAccount?.lifetimeStamps ?? 0,
      segment,
      recentBookings: bookings.slice(0, 15).map((b) => ({
        id: b.id,
        bookingCode: b.bookingCode,
        status: b.status as BookingStatus,
        paymentStatus: b.paymentStatus as PaymentStatus,
        startAt: b.startAt.toISOString(),
        totalPriceAmount: b.totalPriceAmount,
        branchName: b.branch.name,
        staffName: b.staff.displayName,
        serviceNames: b.items.map((it) => it.serviceNameSnapshot),
        customerNote: b.customerNote,
        internalNote: b.internalNote,
      })),
      loyaltyTransactions: (loyaltyAccount?.transactions ?? []).map((tx) => ({
        id: tx.id,
        stampsDelta: tx.stampsDelta,
        pointsDelta: tx.pointsDelta,
        reason: tx.reason,
        createdAt: tx.createdAt.toISOString(),
      })),
    };
  }

  // ============================================================================
  // Internal Helpers
  // ============================================================================

  private async transitionBookingStatus(
    bookingId: string,
    fromStatus: BookingStatus,
    toStatus: BookingStatus,
    changedBy: string,
    reason: string,
  ) {
    const updated = await this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: toStatus,
        statusHistories: {
          create: {
            fromStatus,
            toStatus,
            changedBy,
            reason,
          },
        },
      },
      include: BOOKING_DETAIL_INCLUDE,
    });

    if (toStatus === BookingStatus.CONFIRMED) {
      await this.emitBookingEvent(BOOKING_EVENTS.CONFIRMED, updated, {
        actorUserId: changedBy,
        actedByShop: true,
        reason,
      });
    }

    return this.serializeBooking(updated, true);
  }

  private async emitBookingEvent(
    eventName: string,
    booking: BookingWithDetail,
    meta: {
      actorUserId: string;
      actedByShop: boolean;
      reason?: string | null;
    },
  ): Promise<void> {
    const payload: BookingDomainEventPayload = {
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      businessId: booking.businessId,
      branchId: booking.branchId,
      branchName: booking.branch.name,
      customerId: booking.customerId,
      customerName: booking.customer.fullName,
      staffId: booking.staffId,
      staffDisplayName: booking.staff.displayName,
      status: booking.status as BookingStatus,
      startAt: booking.startAt.toISOString(),
      actorUserId: meta.actorUserId,
      actedByShop: meta.actedByShop,
      reason: meta.reason ?? null,
    };

    try {
      await this.eventEmitter.emitAsync(eventName, payload);
    } catch (error) {
      this.logger.error(
        { err: error, eventName, bookingId: booking.id },
        'Booking domain event listener failed',
      );
    }
  }

  private async selectAvailableStaffOrThrow(
    tx: Prisma.TransactionClient,
    staffAvailabilities: StaffDayAvailability[],
    startAt: Date,
    localDate: string,
    timezone: string,
  ): Promise<StaffDayAvailability> {
    const workingMatches: StaffDayAvailability[] = [];
    const bookableMatches: StaffDayAvailability[] = [];

    for (const candidate of staffAvailabilities) {
      const occupiedEndMs =
        startAt.getTime() +
        (candidate.totalDurationMinutes + candidate.bufferAfterMinutes) *
          60_000;
      const requested = { startMs: startAt.getTime(), endMs: occupiedEndMs };

      if (isIntervalContained(candidate.workingFreeIntervals, requested)) {
        workingMatches.push(candidate);
        if (isIntervalContained(candidate.bookableFreeIntervals, requested)) {
          bookableMatches.push(candidate);
        }
      }
    }

    if (workingMatches.length === 0) {
      throw new UnprocessableEntityException({
        code: 'OUTSIDE_WORKING_HOURS',
        message:
          'Requested time falls outside operating/working hours or overlaps a break/time-off',
      });
    }

    if (bookableMatches.length === 0) {
      throw new ConflictException({
        code: 'BOOKING_SLOT_UNAVAILABLE',
        message:
          'Khung giờ bạn chọn vừa có người đặt. Vui lòng chọn khung giờ khác.',
      });
    }

    if (bookableMatches.length === 1) {
      return bookableMatches[0];
    }

    // Fair load-balancing for "Any available staff": pick fewest bookings on this local date
    const dayStartUtc = localDateMinuteToUtc(localDate, 0, timezone);
    const dayEndUtc = localDateMinuteToUtc(localDate, 1440, timezone);

    const counts = await tx.booking.groupBy({
      by: ['staffId'],
      where: {
        staffId: { in: bookableMatches.map((m) => m.staffId) },
        deletedAt: null,
        status: {
          in: [
            BookingStatus.PENDING,
            BookingStatus.CONFIRMED,
            BookingStatus.IN_PROGRESS,
            BookingStatus.COMPLETED,
          ],
        },
        startAt: { gte: dayStartUtc, lt: dayEndUtc },
      },
      _count: { _all: true },
    });

    const countByStaff = new Map(counts.map((c) => [c.staffId, c._count._all]));

    bookableMatches.sort((a, b) => {
      const diff =
        (countByStaff.get(a.staffId) ?? 0) - (countByStaff.get(b.staffId) ?? 0);
      return diff !== 0 ? diff : a.staffId.localeCompare(b.staffId);
    });

    return bookableMatches[0];
  }

  private assertBookingWindow(
    startAt: Date,
    branch: {
      minAdvanceBookingMinutes: number;
      maxAdvanceBookingDays: number;
    },
    now: Date,
  ): void {
    const minAllowedMs =
      now.getTime() + branch.minAdvanceBookingMinutes * 60_000;
    const maxAllowedMs =
      now.getTime() + branch.maxAdvanceBookingDays * 24 * 60 * 60 * 1000;

    if (startAt.getTime() < minAllowedMs || startAt.getTime() > maxAllowedMs) {
      throw new UnprocessableEntityException({
        code: 'BOOKING_WINDOW_VIOLATION',
        message: `Bookings must be scheduled at least ${branch.minAdvanceBookingMinutes} minutes in advance and within ${branch.maxAdvanceBookingDays} days`,
      });
    }
  }

  private async assertStaffQualifiedForBranchServices(
    db: PrismaService | Prisma.TransactionClient,
    branchId: string,
    staffId: string,
    serviceIds: string[],
  ): Promise<void> {
    const staff = await db.staff.findFirst({
      where: {
        id: staffId,
        branchId,
        deletedAt: null,
        isActive: true,
        isBookable: true,
      },
      select: {
        id: true,
        staffServices: {
          where: { serviceId: { in: serviceIds } },
          select: { serviceId: true },
        },
      },
    });

    if (!staff) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Staff member not found or not bookable at this branch',
      });
    }

    if (staff.staffServices.length !== serviceIds.length) {
      throw new UnprocessableEntityException({
        code: 'STAFF_SERVICE_MISMATCH',
        message:
          'Selected staff member is not assigned to perform all requested services',
      });
    }
  }

  private async loadBookingWithAccessCheck(
    bookingId: string,
    actorUserId: string,
  ): Promise<{ booking: BookingWithDetail; isShopActor: boolean }> {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, deletedAt: null },
      include: BOOKING_DETAIL_INCLUDE,
    });

    if (!booking) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Booking not found',
      });
    }

    // Check if actor is OWNER or authorized STAFF of the booking's business/branch
    const membership = await this.prisma.businessMember.findFirst({
      where: {
        businessId: booking.businessId,
        userId: actorUserId,
        isActive: true,
      },
      select: { role: true, branchId: true },
    });

    const isShopActor = Boolean(
      membership &&
        (membership.role === BusinessMemberRole.OWNER ||
          !membership.branchId ||
          membership.branchId === booking.branchId),
    );

    if (!isShopActor && booking.customerId !== actorUserId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to access this booking',
      });
    }

    return { booking, isShopActor };
  }

  private async loadBookingForShopActor(
    bookingId: string,
    actorUserId: string,
  ): Promise<BookingWithDetail> {
    const { booking, isShopActor } = await this.loadBookingWithAccessCheck(
      bookingId,
      actorUserId,
    );

    if (!isShopActor) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only authorized shop owners or staff can perform this action',
      });
    }

    return booking;
  }

  private async findByIdempotencyKey(
    db: PrismaService | Prisma.TransactionClient,
    customerId: string,
    idempotencyKey: string,
  ): Promise<BookingWithDetail | null> {
    return db.booking.findFirst({
      where: { customerId, idempotencyKey, deletedAt: null },
      include: BOOKING_DETAIL_INCLUDE,
    });
  }

  private normalizeIdempotencyKey(raw?: string): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.length > 128) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Idempotency-Key header must be at most 128 characters',
      });
    }
    return trimmed;
  }

  private generateBookingCode(localDate: string): string {
    const compactDate = localDate.replace(/-/g, '').slice(2); // YYMMDD
    const suffix = randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
    return `BK-${compactDate}-${suffix}`;
  }

  private isExclusionConstraintError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) {
      return false;
    }

    const candidate = error as {
      code?: unknown;
      message?: unknown;
      meta?: { code?: unknown; message?: unknown };
    };

    if (candidate.code === '23P01' || candidate.meta?.code === '23P01') {
      return true;
    }

    const msg = [candidate.message, candidate.meta?.message]
      .filter((m): m is string => typeof m === 'string')
      .join(' ');

    return (
      msg.includes('bookings_no_overlapping_staff_slot') ||
      msg.includes('23P01') ||
      msg.includes('exclusion constraint')
    );
  }

  private serializeBooking(booking: BookingWithDetail, isShopActor: boolean) {
    return {
      id: booking.id,
      bookingCode: booking.bookingCode,
      businessId: booking.businessId,
      status: booking.status,
      branch: booking.branch,
      staff: booking.staff,
      ...(isShopActor ? { customer: booking.customer } : {}),
      isAnyStaffRequested: booking.isAnyStaffRequested,
      startAt: booking.startAt.toISOString(),
      endAt: booking.endAt.toISOString(),
      occupiedEndAt: booking.occupiedEndAt.toISOString(),
      totalDurationMinutes: booking.totalDurationMinutes,
      bufferAfterMinutes: booking.bufferAfterMinutes,
      subtotalPriceAmount:
        booking.subtotalPriceAmount > 0
          ? booking.subtotalPriceAmount
          : booking.totalPriceAmount + booking.discountAmount,
      discountAmount: booking.discountAmount,
      totalPriceAmount: booking.totalPriceAmount,
      voucherCodeSnapshot: booking.voucherCodeSnapshot,
      customerPackageId: booking.customerPackageId,
      packageNameSnapshot: booking.packageNameSnapshot,
      bookedForName: booking.bookedForName,
      bookedForPhone: booking.bookedForPhone,
      checkedInAt: booking.checkedInAt
        ? booking.checkedInAt.toISOString()
        : null,
      currency: booking.currency,
      paymentMethod: booking.paymentMethod,
      paymentStatus: booking.paymentStatus,
      customerNote: booking.customerNote,
      ...(isShopActor ? { internalNote: booking.internalNote } : {}),
      cancellationReason: booking.cancellationReason,
      cancelledAt: booking.cancelledAt
        ? booking.cancelledAt.toISOString()
        : null,
      items: booking.items.map((item) => ({
        id: item.id,
        serviceId: item.serviceId,
        serviceName: item.serviceNameSnapshot,
        durationMinutes: item.durationMinutesSnapshot,
        unitPrice: item.unitPriceSnapshot,
        sortOrder: item.sortOrder,
      })),
      statusHistories: booking.statusHistories.map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        changedBy: h.changedBy,
        reason: h.reason,
        createdAt: h.createdAt.toISOString(),
      })),
      review: booking.review
        ? {
            id: booking.review.id,
            branchRating: booking.review.branchRating,
            staffRating: booking.review.staffRating,
            comment: booking.review.comment,
            photoUrls: Array.isArray(booking.review.photoUrls)
              ? booking.review.photoUrls.filter(
                  (u): u is string => typeof u === 'string',
                )
              : [],
            ownerReply: booking.review.ownerReply,
            ownerRepliedAt: booking.review.ownerRepliedAt
              ? booking.review.ownerRepliedAt.toISOString()
              : null,
            createdAt: booking.review.createdAt.toISOString(),
          }
        : null,
      createdAt: booking.createdAt.toISOString(),
      updatedAt: booking.updatedAt.toISOString(),
    };
  }
}
