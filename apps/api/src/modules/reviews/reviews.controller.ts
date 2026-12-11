import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BusinessMemberRole } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateReviewDto } from './dto/create-review.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import { ReplyReviewDto } from './dto/reply-review.dto';
import { UploadReviewPhotoDto } from './dto/upload-review-photo.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews & Ratings')
@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('reviews/upload-photo')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Upload a base64 JPEG/PNG/WebP photo for attaching to a review',
  })
  @ApiCreatedResponse({ description: 'Review photo uploaded' })
  async uploadReviewPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadReviewPhotoDto,
  ) {
    return this.reviewsService.uploadReviewPhoto(user.id, dto.dataUrl);
  }

  @Post('bookings/:bookingId/review')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Submit a verified review for a completed customer booking',
  })
  @ApiCreatedResponse({ description: 'Verified review created' })
  async createReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId', new ParseUUIDPipe({ version: '4' })) bookingId: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.createReview(user.id, bookingId, dto);
  }

  @Public()
  @Get('branches/:branchId/reviews')
  @ApiOperation({
    summary: 'List public verified reviews and rating summary for a branch',
  })
  @ApiOkResponse({ description: 'Branch reviews and summary returned' })
  async listBranchReviews(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
    @Query() query: ListReviewsQueryDto,
  ) {
    return this.reviewsService.listBranchReviews(branchId, query);
  }

  @Get('businesses/:businessId/reviews')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'List all reviews across a business (Owner / Staff)',
  })
  @ApiOkResponse({ description: 'Business reviews returned' })
  async listBusinessReviews(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Query() query: ListReviewsQueryDto,
  ) {
    return this.reviewsService.listBusinessReviews(businessId, query);
  }

  @Patch('businesses/:businessId/reviews/:reviewId/reply')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'Post or update an official shop reply to a customer review',
  })
  @ApiOkResponse({ description: 'Review reply saved' })
  async replyToReview(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('reviewId', new ParseUUIDPipe({ version: '4' })) reviewId: string,
    @Body() dto: ReplyReviewDto,
  ) {
    return this.reviewsService.replyToReview(businessId, reviewId, dto);
  }
}
