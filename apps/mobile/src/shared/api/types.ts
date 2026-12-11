import type {
  BookingStatus,
  BusinessCategory,
  PaymentMethod,
  PaymentStatus,
  StaffPortfolioImageItem,
} from '@bookly/shared-types';

export interface BranchSummary {
  id: string;
  name: string;
  slug: string;
  addressLine: string;
  ward: string | null;
  district: string;
  city: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  timezone: string;
  currency: string;
  phone?: string | null;
  autoConfirmBookings?: boolean;
  ratingAvg?: number;
  reviewCount?: number;
  distanceKm?: number | null;
  hasAvailableToday?: boolean;
  nextAvailableSlots?: Array<{
    date: string;
    localStartTime: string;
    startAt: string;
  }>;
  images?: Array<{
    id: string;
    url: string;
    altText: string | null;
    isCover: boolean;
  }>;
}

export interface PublicBusinessItem {
  id: string;
  name: string;
  slug: string;
  category: BusinessCategory;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  phone: string | null;
  email?: string | null;
  ratingAvg?: number;
  reviewCount?: number;
  nearestDistanceKm?: number | null;
  hasAvailableToday?: boolean;
  nextAvailableSlots?: Array<{
    date: string;
    localStartTime: string;
    startAt: string;
  }>;
  branches: BranchSummary[];
}

export interface PublicBranchServiceItem {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  basePriceAmount: number;
  baseDurationMinutes: number;
  effectivePriceAmount: number;
  effectiveDurationMinutes: number;
  bufferAfterMinutes: number | null;
  sortOrder: number;
  category: {
    id: string;
    name: string;
    sortOrder: number;
  } | null;
}

export interface PublicStaffItem {
  id: string;
  displayName: string;
  title: string | null;
  bio: string | null;
  avatarUrl: string | null;
  ratingAvg?: number;
  reviewCount?: number;
  portfolioImages?: StaffPortfolioImageItem[];
  estimatedTotalPriceAmount?: number;
  estimatedTotalDurationMinutes?: number;
}

export interface PublicBranchDetail extends BranchSummary {
  slotIntervalMinutes: number;
  defaultBufferMinutes: number;
  minAdvanceBookingMinutes: number;
  maxAdvanceBookingDays: number;
  cancellationDeadlineMinutes: number;
  autoConfirmBookings: boolean;
  ratingAvg?: number;
  reviewCount?: number;
  business: {
    id: string;
    name: string;
    slug: string;
    category: BusinessCategory;
    logoUrl: string | null;
  };
  operatingHours: Array<{
    dayOfWeek: number;
    openMinute: number | null;
    closeMinute: number | null;
    isClosed: boolean;
  }>;
  services: PublicBranchServiceItem[];
  staff: PublicStaffItem[];
}

export interface AvailabilitySlot {
  startAt: string;
  endAt: string;
  localStartTime: string;
  localEndTime: string;
  availableStaffCount: number;
}

export interface BranchAvailabilityResponse {
  branchId: string;
  date: string;
  timezone: string;
  slotIntervalMinutes: number;
  totalDurationMinutes: number;
  bufferAfterMinutes: number;
  totalPriceAmount: number;
  currency: string;
  slots: AvailabilitySlot[];
}

export interface BookingDetailItem {
  id: string;
  bookingCode: string;
  businessId: string;
  status: BookingStatus;
  branch: {
    id: string;
    name: string;
    addressLine: string;
    district: string;
    city: string;
    phone: string | null;
    timezone: string;
    cancellationDeadlineMinutes: number;
  };
  staff: {
    id: string;
    displayName: string;
    title: string | null;
    avatarUrl: string | null;
  };
  isAnyStaffRequested: boolean;
  startAt: string;
  endAt: string;
  occupiedEndAt: string;
  totalDurationMinutes: number;
  bufferAfterMinutes: number;
  subtotalPriceAmount?: number;
  discountAmount?: number;
  totalPriceAmount: number;
  voucherCodeSnapshot?: string | null;
  customerPackageId?: string | null;
  packageNameSnapshot?: string | null;
  bookedForName?: string | null;
  bookedForPhone?: string | null;
  checkedInAt?: string | null;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  customerNote: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  items: Array<{
    id: string;
    serviceId: string;
    serviceName: string;
    durationMinutes: number;
    unitPrice: number;
    sortOrder: number;
  }>;
  statusHistories: Array<{
    id: string;
    fromStatus: BookingStatus | null;
    toStatus: BookingStatus;
    changedBy: string | null;
    reason: string | null;
    createdAt: string;
  }>;
  review?: {
    id: string;
    branchRating: number;
    staffRating: number;
    comment: string | null;
    photoUrls?: string[];
    ownerReply: string | null;
    ownerRepliedAt: string | null;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}
