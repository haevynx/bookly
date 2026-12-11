import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { BusinessMemberRole } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../auth/types/authenticated-user.type';
import { BookingsService } from './bookings.service';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { CheckInBookingDto } from './dto/check-in-booking.dto';
import { CompleteBookingDto } from './dto/complete-booking.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { ListBusinessBookingsQueryDto } from './dto/list-business-bookings-query.dto';
import { ListMyBookingsQueryDto } from './dto/list-my-bookings-query.dto';
import { RejectBookingDto } from './dto/reject-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';
import { UpdateInternalNoteDto } from './dto/update-internal-note.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  // ============================================================================
  // Customer Booking Endpoints
  // ============================================================================

  @Post('bookings')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'UUID key preventing duplicate bookings on client retries',
  })
  @ApiOperation({
    summary:
      'Create a booking safely (idempotent, transactional lock, PostgreSQL Exclusion Constraint)',
  })
  @ApiCreatedResponse({ description: 'Booking created' })
  async createBooking(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.bookingsService.createBooking(user.id, dto, idempotencyKey);
  }

  @Get('bookings/my')
  @ApiOperation({ summary: 'List current customer upcoming or past bookings' })
  @ApiOkResponse({ description: 'Customer bookings returned' })
  async listMyBookings(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListMyBookingsQueryDto,
  ) {
    return this.bookingsService.listMyBookings(user.id, query);
  }

  @Get('bookings/:bookingId')
  @ApiOperation({
    summary:
      'Get booking detail (accessible by owning customer or authorized shop owner/staff)',
  })
  @ApiOkResponse({ description: 'Booking detail returned' })
  async getBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.getBookingDetail(bookingId, user.id);
  }

  @Patch('bookings/:bookingId/cancel')
  @ApiOperation({
    summary:
      'Cancel a booking (enforces cancellation deadline for customers; requires reason for shop staff)',
  })
  @ApiOkResponse({ description: 'Booking cancelled' })
  async cancelBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancelBooking(bookingId, user.id, dto);
  }

  @Patch('bookings/:bookingId/reschedule')
  @ApiOperation({
    summary:
      'Atomically reschedule a booking to a new slot/staff (preserves original booking if new slot conflicts)',
  })
  @ApiOkResponse({ description: 'Booking rescheduled' })
  async rescheduleBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.rescheduleBooking(bookingId, user.id, dto);
  }

  // ============================================================================
  // Shop Owner / Staff Booking Management Endpoints
  // ============================================================================

  @Get('businesses/:businessId/bookings')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'List bookings for a business/branch with filters (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Business bookings returned' })
  async listBusinessBookings(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Query() query: ListBusinessBookingsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.bookingsService.listBusinessBookings(
      businessId,
      query,
      req.businessMembership,
    );
  }

  @Post('businesses/:businessId/bookings/check-in')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary:
      'QR / code check-in at reception (transitions booking to IN_PROGRESS and stamps checkedInAt)',
  })
  @ApiOkResponse({ description: 'Booking checked in' })
  async checkInBooking(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CheckInBookingDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.bookingsService.checkInByCode(
      businessId,
      user.id,
      dto.bookingCode,
      req.businessMembership,
    );
  }

  @Patch('bookings/:bookingId/confirm')
  @ApiOperation({ summary: 'Confirm a PENDING booking (Owner / Staff)' })
  @ApiOkResponse({ description: 'Booking confirmed' })
  async confirmBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.confirmBooking(bookingId, user.id);
  }

  @Patch('bookings/:bookingId/reject')
  @ApiOperation({
    summary: 'Reject a PENDING booking with mandatory reason (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Booking rejected' })
  async rejectBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RejectBookingDto,
  ) {
    return this.bookingsService.rejectBooking(bookingId, user.id, dto);
  }

  @Patch('bookings/:bookingId/start')
  @ApiOperation({
    summary: 'Mark a CONFIRMED booking as IN_PROGRESS (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Booking started' })
  async startBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.startBooking(bookingId, user.id);
  }

  @Patch('bookings/:bookingId/complete')
  @ApiOperation({
    summary:
      'Mark a CONFIRMED or IN_PROGRESS booking as COMPLETED (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Booking completed' })
  async completeBooking(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CompleteBookingDto,
  ) {
    return this.bookingsService.completeBooking(bookingId, user.id, dto);
  }

  @Patch('bookings/:bookingId/no-show')
  @ApiOperation({
    summary: 'Mark a CONFIRMED booking as NO_SHOW after start time (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Booking marked as no-show' })
  async markNoShow(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.markNoShow(bookingId, user.id);
  }

  @Patch('bookings/:bookingId/payment-status')
  @ApiOperation({
    summary:
      'Record internal store payment or deposit status (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Booking payment status updated' })
  async updatePaymentStatus(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePaymentStatusDto,
  ) {
    return this.bookingsService.updatePaymentStatus(bookingId, user.id, dto);
  }

  @Patch('bookings/:bookingId/internal-note')
  @ApiOperation({
    summary: 'Update internal store / POS note for a booking (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Booking internal note updated' })
  async updateInternalNote(
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateInternalNoteDto,
  ) {
    return this.bookingsService.updateInternalNote(bookingId, user.id, dto);
  }

  @Get('businesses/:businessId/customers')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary:
      'List CRM customer directory with lifetime spend, visits, and loyalty stamps (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Business customers returned' })
  async listBusinessCustomers(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Query('search') search?: string,
    @Query('segment') segment?: string,
  ) {
    return this.bookingsService.listBusinessCustomers(businessId, {
      search,
      segment,
    });
  }

  @Get('businesses/:businessId/customers/:customerId')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary:
      'Get full CRM detail for a customer including visit history and loyalty log (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Customer detail returned' })
  async getBusinessCustomerDetail(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('customerId', new ParseUUIDPipe({ version: '4' }))
    customerId: string,
  ) {
    return this.bookingsService.getBusinessCustomerDetail(
      businessId,
      customerId,
    );
  }
}
