import type { NavigatorScreenParams } from '@react-navigation/native';
import type { BookingDetailItem } from '../shared/api/types';

export type CustomerTabParamList = {
  HomeTab: undefined;
  SearchTab: undefined;
  AppointmentsTab: undefined;
  NotificationsTab: undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  Onboarding: undefined;
  Welcome: undefined;
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  Login: { returnToBookingConfirm?: boolean } | undefined;
  Register: { returnToBookingConfirm?: boolean } | undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
  BusinessDetail: { businessIdOrSlug: string; businessName?: string };
  BranchDetail: { branchId: string; branchName?: string };
  ServiceSelection: { branchId: string };
  StaffSelection: undefined;
  SlotSelection: undefined;
  BookingConfirm: undefined;
  BookingSuccess: { booking: BookingDetailItem };
  BookingDetail: { bookingId: string };
  RescheduleBooking: { booking: BookingDetailItem };
  Notifications: undefined;
  EditProfile: undefined;
  ChangePassword: undefined;
  LoyaltyCards: undefined;
  PackagesWallet: undefined;
  ChatInbox: undefined;
  ChatThread: {
    conversationId: string;
    branchName?: string;
    businessName?: string;
  };
  SavedAndWaitlist: { initialTab?: 'favorites' | 'waitlist' } | undefined;
  Settings: undefined;
  HelpSupport: undefined;
  LegalDocument: { type: 'privacy' | 'terms' };
};
