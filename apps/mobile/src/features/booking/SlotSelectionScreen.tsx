import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarRemove,
  Clock,
  Moon,
  Sun1,
  SunFog,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import type { AvailabilitySlot } from '../../shared/api/types';
import {
  AnimatedPressable,
  BookingStepProgress,
} from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  ScreenHeader,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import {
  colors,
  radii,
  shadows,
  spacing,
} from '../../shared/theme/tokens';
import {
  formatDuration,
  formatVnd,
  getUpcomingLocalDates,
} from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'SlotSelection'>;

function groupSlotsByPeriod(slots: AvailabilitySlot[]) {
  const morning: AvailabilitySlot[] = [];
  const afternoon: AvailabilitySlot[] = [];
  const evening: AvailabilitySlot[] = [];

  for (const slot of slots) {
    const hour = Number(slot.localStartTime.split(':')[0] ?? 0);
    if (hour < 12) morning.push(slot);
    else if (hour < 17) afternoon.push(slot);
    else evening.push(slot);
  }

  return [
    {
      key: 'morning',
      label: 'Buổi sáng',
      renderIcon: () => <SunFog size={17} color={colors.brand} variant="Bulk" />,
      slots: morning,
    },
    {
      key: 'afternoon',
      label: 'Buổi chiều',
      renderIcon: () => <Sun1 size={17} color={colors.brand} variant="Bulk" />,
      slots: afternoon,
    },
    {
      key: 'evening',
      label: 'Buổi tối',
      renderIcon: () => <Moon size={17} color={colors.brand} variant="Bulk" />,
      slots: evening,
    },
  ].filter((g) => g.slots.length > 0);
}

export function SlotSelectionScreen({ navigation }: Props): React.JSX.Element {
  const dates = useMemo(() => getUpcomingLocalDates(14), []);
  const branch = useBookingDraftStore((s) => s.branch);
  const selectedServices = useBookingDraftStore((s) => s.selectedServices);
  const selectedStaff = useBookingDraftStore((s) => s.selectedStaff);
  const selectedSlot = useBookingDraftStore((s) => s.selectedSlot);
  const storedDate = useBookingDraftStore((s) => s.selectedDate);
  const setSelectedDateAndSlot = useBookingDraftStore(
    (s) => s.setSelectedDateAndSlot,
  );
  const clearSlotSelection = useBookingDraftStore((s) => s.clearSlotSelection);

  const [activeDate, setActiveDate] = useState<string>(
    storedDate ?? dates[0].dateStr,
  );

  const serviceIds = selectedServices.map((s) => s.id);

  const availabilityQuery = useQuery({
    queryKey: [
      'availability',
      branch?.id,
      activeDate,
      serviceIds,
      selectedStaff?.id ?? 'ANY',
    ],
    queryFn: () =>
      bookingsApi.getAvailability({
        branchId: branch!.id,
        date: activeDate,
        serviceIds,
        staffId: selectedStaff?.id ?? null,
      }),
    enabled: Boolean(branch?.id && serviceIds.length > 0),
    staleTime: 0,
  });

  const handleSelectDate = (dateStr: string) => {
    setActiveDate(dateStr);
    clearSlotSelection();
  };

  const handleSelectSlot = (slot: AvailabilitySlot) => {
    setSelectedDateAndSlot(activeDate, slot);
  };

  const periodGroups = useMemo(
    () => groupSlotsByPeriod(availabilityQuery.data?.slots ?? []),
    [availabilityQuery.data?.slots],
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Chọn ngày & giờ"
        subtitle={
          selectedStaff
            ? `Chuyên viên: ${selectedStaff.displayName}`
            : 'Chuyên viên: Tự động phân bổ'
        }
        onBack={() => navigation.goBack()}
      />
      <BookingStepProgress currentStep={3} />

      <View style={styles.dateStripContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateStrip}
        >
          {dates.map((d) => {
            const active = activeDate === d.dateStr;
            return (
              <AnimatedPressable
                key={d.dateStr}
                style={[styles.dateChip, active && styles.dateChipActive]}
                onPress={() => handleSelectDate(d.dateStr)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[styles.dateWeekday, active && styles.dateTextActive]}
                  numberOfLines={1}
                >
                  {d.weekdayLabel}
                </Text>
                <Text
                  style={[styles.dateNumber, active && styles.dateTextActive]}
                  numberOfLines={1}
                >
                  {d.dayNumber}
                </Text>
                <Text
                  style={[styles.dateMonth, active && styles.dateMonthActive]}
                  numberOfLines={1}
                >
                  {d.monthLabel}
                </Text>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      </View>

      {availabilityQuery.isLoading || availabilityQuery.isFetching ? (
        <LoadingView label="Đang tính khung giờ trống theo thời gian thực..." />
      ) : availabilityQuery.isError ? (
        <View style={styles.padded}>
          <ErrorBanner
            message={availabilityQuery.error.message}
            onRetry={() => {
              void availabilityQuery.refetch();
            }}
          />
        </View>
      ) : periodGroups.length === 0 ? (
        <EmptyState
          icon={
            <CalendarRemove size={26} color={colors.brand} variant="Bulk" />
          }
          title="Không còn khung giờ trống"
          description="Chi nhánh hoặc nhân viên đã kín lịch hoặc nghỉ trong ngày này. Hãy chọn ngày khác."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.slotsScroll}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.metaBar}>
            <View style={styles.metaRow}>
              <Clock size={15} color={colors.brand} variant="Bulk" />
              <Text style={styles.metaText}>
                {formatDuration(
                  availabilityQuery.data?.totalDurationMinutes ?? 0,
                )}
                {' · '}Tạm tính{' '}
                {formatVnd(availabilityQuery.data?.totalPriceAmount ?? 0)}
              </Text>
            </View>
            <Text style={styles.tzText}>
              Múi giờ: {availabilityQuery.data?.timezone}
            </Text>
          </Card>

          {periodGroups.map((group) => (
            <View key={group.key} style={styles.periodSection}>
              <View style={styles.periodHeader}>
                {group.renderIcon()}
                <Text style={styles.periodTitle}>{group.label}</Text>
                <Text style={styles.periodCount}>
                  {group.slots.length} khung giờ
                </Text>
              </View>

              <View style={styles.grid}>
                {group.slots.map((slot) => {
                  const isSelected = selectedSlot?.startAt === slot.startAt;
                  return (
                    <AnimatedPressable
                      key={slot.startAt}
                      style={[
                        styles.slotCell,
                        isSelected && styles.slotCellActive,
                      ]}
                      onPress={() => handleSelectSlot(slot)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text
                        style={[
                          styles.slotTime,
                          isSelected && styles.slotTimeActive,
                        ]}
                        numberOfLines={1}
                      >
                        {slot.localStartTime}
                      </Text>
                      {!selectedStaff ? (
                        <Text
                          style={[
                            styles.slotCount,
                            isSelected && styles.slotCountActive,
                          ]}
                          numberOfLines={1}
                        >
                          {slot.availableStaffCount} thợ trống
                        </Text>
                      ) : null}
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <StickyFooterBar>
        <Button
          variant="brand"
          label={
            selectedSlot
              ? `Xác nhận khung giờ ${selectedSlot.localStartTime}`
              : 'Chọn 1 khung giờ để tiếp tục'
          }
          rightIcon={
            selectedSlot ? (
              <ArrowRight size={17} color={colors.white} variant="Linear" />
            ) : undefined
          }
          disabled={!selectedSlot}
          onPress={() => navigation.navigate('BookingConfirm')}
        />
      </StickyFooterBar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  dateStripContainer: {
    height: 100,
    justifyContent: 'center',
  },
  dateStrip: {
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: 8,
  },
  dateChip: {
    width: 70,
    height: 82,
    borderRadius: 16,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...shadows.soft,
  },
  dateChipActive: {
    backgroundColor: colors.primary,
  },
  dateWeekday: { fontSize: 11.5, fontWeight: '600', color: colors.textSecondary },
  dateNumber: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dateMonth: { fontSize: 11, color: colors.textMuted },
  dateTextActive: { color: colors.white },
  dateMonthActive: { color: colors.brandLight },
  padded: { padding: spacing.md },
  slotsScroll: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    gap: 18,
    paddingBottom: spacing.xl,
  },
  metaBar: {
    paddingVertical: 13,
    paddingHorizontal: 15,
    gap: 3,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metaText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  tzText: { fontSize: 12, color: colors.textMuted },
  periodSection: { gap: 10 },
  periodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 2,
  },
  periodTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  periodCount: {
    fontSize: 12.5,
    color: colors.textMuted,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  slotCell: {
    width: '31%',
    paddingVertical: 13,
    paddingHorizontal: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...shadows.soft,
  },
  slotCellActive: {
    backgroundColor: colors.brand,
  },
  slotTime: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  slotCount: { fontSize: 11, color: colors.textMuted },
  slotTimeActive: { color: colors.white },
  slotCountActive: { color: 'rgba(255, 255, 255, 0.88)' },
});
