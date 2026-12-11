import { Alert } from '../components/AlertDialog';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BookingStatus } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../api/businessesApi';
import type { BookingDetailItem, PublicStaffItem } from '../api/types';
import { useAppStore } from '../store/useAppStore';
import {
  MAX_BOOKING_SERVICES,
  useBookingDraftStore,
} from '../store/useBookingDraftStore';

const REBOOKABLE_STATUSES = new Set<BookingStatus>([
  BookingStatus.COMPLETED,
  BookingStatus.CANCELLED,
  BookingStatus.NO_SHOW,
  BookingStatus.REJECTED,
]);

export function canRebookBooking(status: BookingStatus): boolean {
  return REBOOKABLE_STATUSES.has(status);
}

export async function rebookFromBooking(
  booking: BookingDetailItem,
  navigation: NativeStackNavigationProp<RootStackParamList>,
): Promise<void> {
  const isVi = useAppStore.getState().language === 'vi';

  try {
    const branchDetail = await businessesApi.getBranchDetail(booking.branch.id);

    const serviceMap = new Map(branchDetail.services.map((s) => [s.id, s]));
    const matchedServices = booking.items
      .map((item) => serviceMap.get(item.serviceId))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .slice(0, MAX_BOOKING_SERVICES);

    let matchedStaff: PublicStaffItem | null = null;
    if (!booking.isAnyStaffRequested && matchedServices.length > 0) {
      const eligibleStaff = await businessesApi.listBranchStaff(
        branchDetail.id,
        matchedServices.map((s) => s.id),
      );
      matchedStaff =
        eligibleStaff.find((s) => s.id === booking.staff.id) ?? null;
    }

    useBookingDraftStore.getState().hydrateDraftForRebook({
      branch: {
        id: branchDetail.id,
        businessName: branchDetail.business.name,
        name: branchDetail.name,
        addressLine: branchDetail.addressLine,
        district: branchDetail.district,
        city: branchDetail.city,
        timezone: branchDetail.timezone,
        autoConfirmBookings: branchDetail.autoConfirmBookings,
      },
      services: matchedServices,
      staff: matchedStaff,
    });

    if (matchedServices.length > 0) {
      navigation.navigate('SlotSelection');
    } else {
      navigation.navigate('ServiceSelection', { branchId: branchDetail.id });
    }
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : isVi
          ? 'Không thể tải thông tin chi nhánh để đặt lại lúc này.'
          : 'Could not load branch details for rebooking right now.';

    Alert.alert(
      isVi ? 'Không thể đặt lại' : 'Unable to rebook',
      message,
    );
  }
}
