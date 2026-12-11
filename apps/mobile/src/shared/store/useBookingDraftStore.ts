import { create } from 'zustand';
import type {
  AvailabilitySlot,
  PublicBranchServiceItem,
  PublicStaffItem,
} from '../api/types';
import { generateIdempotencyKey } from '../utils/format';

export interface DraftBranchInfo {
  id: string;
  businessId?: string;
  businessName: string;
  name: string;
  addressLine: string;
  district: string;
  city: string;
  timezone: string;
  autoConfirmBookings: boolean;
}

interface BookingDraftState {
  branch: DraftBranchInfo | null;
  selectedServices: PublicBranchServiceItem[];
  selectedStaff: PublicStaffItem | null; // null = "Any available staff"
  selectedDate: string | null;
  selectedSlot: AvailabilitySlot | null;
  idempotencyKey: string;
  startBookingForBranch: (
    branch: DraftBranchInfo,
    initialDate?: string | null,
  ) => void;
  hydrateDraftForRebook: (params: {
    branch: DraftBranchInfo;
    services: PublicBranchServiceItem[];
    staff: PublicStaffItem | null;
  }) => void;
  toggleService: (service: PublicBranchServiceItem) => void;
  setSelectedStaff: (staff: PublicStaffItem | null) => void;
  setSelectedDateAndSlot: (date: string, slot: AvailabilitySlot) => void;
  clearSlotSelection: () => void;
  resetDraft: () => void;
}

export const MAX_BOOKING_SERVICES = 5;

export const useBookingDraftStore = create<BookingDraftState>((set) => ({
  branch: null,
  selectedServices: [],
  selectedStaff: null,
  selectedDate: null,
  selectedSlot: null,
  idempotencyKey: generateIdempotencyKey(),

  startBookingForBranch: (branch, initialDate = null) =>
    set({
      branch,
      selectedServices: [],
      selectedStaff: null,
      selectedDate: initialDate,
      selectedSlot: null,
      idempotencyKey: generateIdempotencyKey(),
    }),

  hydrateDraftForRebook: ({ branch, services, staff }) =>
    set({
      branch,
      selectedServices: services.slice(0, MAX_BOOKING_SERVICES),
      selectedStaff: staff,
      selectedDate: null,
      selectedSlot: null,
      idempotencyKey: generateIdempotencyKey(),
    }),

  toggleService: (service) =>
    set((state) => {
      const exists = state.selectedServices.some((s) => s.id === service.id);
      if (exists) {
        return {
          selectedServices: state.selectedServices.filter(
            (s) => s.id !== service.id,
          ),
          selectedStaff: null,
          selectedSlot: null,
          idempotencyKey: generateIdempotencyKey(),
        };
      }

      if (state.selectedServices.length >= MAX_BOOKING_SERVICES) {
        return state;
      }

      return {
        selectedServices: [...state.selectedServices, service],
        selectedStaff: null,
        selectedSlot: null,
        idempotencyKey: generateIdempotencyKey(),
      };
    }),

  setSelectedStaff: (staff) =>
    set({
      selectedStaff: staff,
      selectedSlot: null,
      idempotencyKey: generateIdempotencyKey(),
    }),

  setSelectedDateAndSlot: (date, slot) =>
    set({
      selectedDate: date,
      selectedSlot: slot,
      idempotencyKey: generateIdempotencyKey(),
    }),

  clearSlotSelection: () =>
    set({
      selectedSlot: null,
      idempotencyKey: generateIdempotencyKey(),
    }),

  resetDraft: () =>
    set({
      branch: null,
      selectedServices: [],
      selectedStaff: null,
      selectedDate: null,
      selectedSlot: null,
      idempotencyKey: generateIdempotencyKey(),
    }),
}));
