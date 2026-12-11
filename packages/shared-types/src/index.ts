export enum PlatformRole {
  USER = 'USER',
  SYSTEM_ADMIN = 'SYSTEM_ADMIN',
}

export enum BusinessCategory {
  BARBER_SHOP = 'BARBER_SHOP',
  HAIR_SALON = 'HAIR_SALON',
  BOTH = 'BOTH',
}

export enum BusinessStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum BusinessMemberRole {
  OWNER = 'OWNER',
  STAFF = 'STAFF',
}

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
  NO_SHOW = 'NO_SHOW',
}

export enum PaymentMethod {
  PAY_AT_STORE = 'PAY_AT_STORE',
}

export enum PaymentStatus {
  UNPAID = 'UNPAID',
  DEPOSIT_RECORDED = 'DEPOSIT_RECORDED',
  PAID = 'PAID',
  REFUNDED = 'REFUNDED',
}

export enum NotificationType {
  BOOKING_CREATED = 'BOOKING_CREATED',
  BOOKING_CONFIRMED = 'BOOKING_CONFIRMED',
  BOOKING_REJECTED = 'BOOKING_REJECTED',
  BOOKING_CANCELLED = 'BOOKING_CANCELLED',
  BOOKING_RESCHEDULED = 'BOOKING_RESCHEDULED',
  BOOKING_REMINDER = 'BOOKING_REMINDER',
  WAITLIST_SLOT_OPENED = 'WAITLIST_SLOT_OPENED',
}

export enum VoucherDiscountType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED_AMOUNT = 'FIXED_AMOUNT',
}

export enum WaitlistStatus {
  ACTIVE = 'ACTIVE',
  NOTIFIED = 'NOTIFIED',
  BOOKED = 'BOOKED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

export enum ChatSenderRole {
  CUSTOMER = 'CUSTOMER',
  SHOP = 'SHOP',
}

export enum CustomerPackageStatus {
  ACTIVE = 'ACTIVE',
  EXHAUSTED = 'EXHAUSTED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

export interface ResponseMeta {
  timestamp: string;
  requestId: string;
}

export interface PaginationMeta extends ResponseMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  data: T;
  meta: ResponseMeta;
}

export interface ApiPaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
  meta: ResponseMeta & {
    path: string;
  };
}

export interface HealthCheckData {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  uptimeSeconds: number;
  database: {
    status: 'up' | 'down';
    latencyMs?: number;
  };
}

export interface UserMembershipSummary {
  id: string;
  businessId: string;
  businessName: string;
  role: BusinessMemberRole;
  branchId: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  hairType?: string | null;
  styleNote?: string | null;
  allergyNote?: string | null;
  platformRole: PlatformRole;
  isActive: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  memberships?: UserMembershipSummary[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
}

export interface AuthResponseData {
  user: UserProfile;
  tokens: AuthTokens;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface BusinessAnalyticsOverview {
  businessId: string;
  branchId: string | null;
  from: string;
  to: string;
  currency: string;
  summary: {
    totalBookings: number;
    byStatus: Record<BookingStatus, number>;
    cancellationRate: number;
    noShowRate: number;
    completedRevenueAmount: number;
    projectedRevenueAmount: number;
    paidRevenueAmount: number;
  };
  topServices: Array<{
    serviceId: string;
    serviceName: string;
    bookingCount: number;
    revenueAmount: number;
  }>;
  staffPerformance: Array<{
    staffId: string;
    displayName: string;
    totalBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    noShowBookings: number;
    completedRevenueAmount: number;
  }>;
  dailySeries?: Array<{
    date: string;
    label: string;
    completedRevenueAmount: number;
    projectedRevenueAmount: number;
    bookingCount: number;
    completedCount: number;
  }>;
  hourlyDistribution?: Array<{
    hour: number;
    label: string;
    bookingCount: number;
    revenueAmount: number;
  }>;
  heatmapMatrix?: Array<{
    dayOfWeek: number; // 1=Mon..6=Sat, 0=Sun
    dayLabel: string;
    slotIndex: number; // 0=Sáng, 1=Trưa, 2=Chiều, 3=Tối
    slotLabel: string;
    bookingCount: number;
    revenueAmount: number;
  }>;
}

export interface ReviewItem {
  id: string;
  bookingId: string;
  businessId: string;
  branchId: string;
  branchName?: string;
  staffId: string;
  staffName: string;
  customerId: string;
  customerName: string;
  branchRating: number;
  staffRating: number;
  comment: string | null;
  photoUrls?: string[];
  ownerReply: string | null;
  ownerRepliedAt: string | null;
  createdAt: string;
}

export interface BranchReviewsSummary {
  ratingAvg: number;
  reviewCount: number;
  photosCount?: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface FavoriteBranchItem {
  branchId: string;
  branchName: string;
  branchSlug: string;
  addressLine: string;
  district: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  ratingAvg: number;
  reviewCount: number;
  autoConfirmBookings: boolean;
  coverUrl: string | null;
  business: {
    id: string;
    name: string;
    slug: string;
    category: BusinessCategory;
    logoUrl: string | null;
  };
  favoritedAt: string;
}

export interface VoucherItem {
  id: string;
  businessId: string;
  branchId: string | null;
  code: string;
  title: string;
  description: string | null;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

export interface VoucherValidationResult {
  valid: boolean;
  voucher: VoucherItem;
  subtotalAmount: number;
  discountAmount: number;
  finalAmount: number;
}

export interface LoyaltyAccountSummary {
  id: string;
  businessId: string;
  businessName: string;
  businessLogoUrl: string | null;
  stampsCount: number;
  stampsTarget: number;
  lifetimeStamps: number;
  pointsBalance: number;
  canRedeemReward: boolean;
  recentTransactions: Array<{
    id: string;
    stampsDelta: number;
    pointsDelta: number;
    reason: string;
    createdAt: string;
  }>;
}

export interface WaitlistEntryItem {
  id: string;
  branchId: string;
  branchName: string;
  businessName: string;
  staffId: string | null;
  staffName: string | null;
  preferredDate: string;
  preferredStartTime: string | null;
  serviceIds: string[];
  status: WaitlistStatus;
  notifiedAt: string | null;
  createdAt: string;
}

export interface StaffPortfolioImageItem {
  id: string;
  staffId: string;
  url: string;
  caption: string | null;
  sortOrder: number;
  createdAt: string;
}

export type DevicePlatform = 'IOS' | 'ANDROID' | 'WEB';

export interface ForgotPasswordResponse {
  message: string;
  expiresInMinutes: number;
}

export interface DeviceTokenItem {
  id: string;
  platform: DevicePlatform;
  deviceName: string | null;
  appVersion: string | null;
  isActive: boolean;
  lastSeenAt: string;
}

export interface QuickSlotPreview {
  date: string;
  localStartTime: string;
  startAt: string;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderRole: ChatSenderRole;
  senderName: string;
  content: string | null;
  imageUrl: string | null;
  createdAt: string;
}

export interface ConversationItem {
  id: string;
  businessId: string;
  businessName: string;
  branchId: string;
  branchName: string;
  branchDistrict: string;
  branchCity: string;
  branchCoverUrl: string | null;
  lastBookingId: string | null;
  lastBookingCode: string | null;
  lastMessageText: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

export interface ServicePackageItem {
  id: string;
  businessId: string;
  businessName: string;
  branchId: string | null;
  name: string;
  description: string | null;
  totalSessions: number;
  priceAmount: number;
  originalPriceAmount: number;
  savingsAmount: number;
  validityDays: number;
  applicableServiceIds: string[];
  isActive: boolean;
}

export interface CustomerPackageItem {
  id: string;
  businessId: string;
  businessName: string;
  packageId: string;
  packageName: string;
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  pricePaidAmount: number;
  status: CustomerPackageStatus;
  purchasedAt: string;
  expiresAt: string;
  isUsable: boolean;
}

export type BusinessCustomerSegment = 'VIP' | 'RETURNING' | 'NEW' | 'AT_RISK';

export interface BusinessCustomerSummary {
  customerId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  hairType: string | null;
  styleNote: string | null;
  allergyNote: string | null;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  noShowBookings: number;
  totalSpentAmount: number;
  lastVisitAt: string | null;
  stampsCount: number;
  lifetimeStamps: number;
  segment: BusinessCustomerSegment;
}

export interface BusinessCustomerDetail extends BusinessCustomerSummary {
  recentBookings: Array<{
    id: string;
    bookingCode: string;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    startAt: string;
    totalPriceAmount: number;
    branchName: string;
    staffName: string;
    serviceNames: string[];
    customerNote: string | null;
    internalNote: string | null;
  }>;
  loyaltyTransactions: Array<{
    id: string;
    stampsDelta: number;
    pointsDelta: number;
    reason: string;
    createdAt: string;
  }>;
}

export interface BusinessWaitlistItem {
  id: string;
  branchId: string;
  branchName: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string;
  staffId: string | null;
  staffName: string | null;
  preferredDate: string;
  preferredStartTime: string | null;
  serviceIds: string[];
  serviceNames: string[];
  status: WaitlistStatus;
  notifiedAt: string | null;
  createdAt: string;
}

export interface ServiceCategoryItem {
  id: string;
  businessId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BusinessMemberItem {
  id: string;
  role: BusinessMemberRole;
  isActive: boolean;
  branchId: string | null;
  branch: { id: string; name: string } | null;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
  };
  createdAt: string;
}
