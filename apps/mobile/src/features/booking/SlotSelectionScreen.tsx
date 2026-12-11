import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Alert } from '../../shared/components/AlertDialog';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarRemove,
  Clock,
  Moon,
  Sun1,
  SunFog,
} from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import type { AvailabilitySlot } from '../../shared/api/types';
import { waitlistApi } from '../../shared/api/waitlistApi';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  AnimatedPressable,
  BookingStepProgress,
} from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  ScreenHeader,
  SlotGridSkeleton,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import {
  HAIRLINE,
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

function groupSlotsByPeriod(slots: AvailabilitySlot[], iconColor: string) {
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
      renderIcon: () => (
        <SunFog size={17} color={iconColor} variant="Bulk" />
      ),
      slots: morning,
    },
    {
      key: 'afternoon',
      label: 'Buổi chiều',
      renderIcon: () => (
        <Sun1 size={17} color={iconColor} variant="Bulk" />
      ),
      slots: afternoon,
    },
    {
      key: 'evening',
      label: 'Buổi tối',
      renderIcon: () => (
        <Moon size={17} color={iconColor} variant="Bulk" />
      ),
      slots: evening,
    },
  ].filter((g) => g.slots.length > 0);
}

export function SlotSelectionScreen({ navigation }: Props): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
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

  const authStatus = useAuthStore((s) => s.status);
  const [activeDate, setActiveDate] = useState<string>(
    storedDate ?? dates[0].dateStr,
  );

  const serviceIds = selectedServices.map((s) => s.id);

  const waitlistMutation = useMutation({
    mutationFn: () =>
      waitlistApi.joinWaitlist({
        branchId: branch!.id,
        serviceIds,
        staffId: selectedStaff?.id ?? null,
        preferredDate: activeDate,
      }),
    onSuccess: () => {
      Alert.alert(
        'Đã đăng ký danh sách chờ',
        `Bookly sẽ gửi thông báo ngay khi có khách hủy lịch trong ngày ${activeDate}.`,
      );
    },
    onError: (err) => {
      Alert.alert('Thông báo danh sách chờ', err.message);
    },
  });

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
    () => groupSlotsByPeriod(availabilityQuery.data?.slots ?? [], colors.brand),
    [availabilityQuery.data?.slots, colors.brand],
  );

  const isDayEmpty =
    !availabilityQuery.isPending &&
    !availabilityQuery.isFetching &&
    !availabilityQuery.isError &&
    periodGroups.length === 0;

  const nextAvailableDayQuery = useQuery({
    queryKey: [
      'nextAvailableDay',
      branch?.id,
      activeDate,
      serviceIds,
      selectedStaff?.id ?? 'ANY',
    ],
    queryFn: async () => {
      const idx = dates.findIndex((d) => d.dateStr === activeDate);
      const candidates = dates.slice(idx + 1, idx + 5);
      for (const candidate of candidates) {
        const res = await bookingsApi.getAvailability({
          branchId: branch!.id,
          date: candidate.dateStr,
          serviceIds,
          staffId: selectedStaff?.id ?? null,
        });
        if (res.slots.length > 0) {
          return {
            dateStr: candidate.dateStr,
            label: `${candidate.weekdayLabel}, ${candidate.dayNumber}/${candidate.monthLabel}`,
            firstSlot: res.slots[0].localStartTime,
            count: res.slots.length,
          };
        }
      }
      return null;
    },
    enabled: Boolean(isDayEmpty && branch?.id && serviceIds.length > 0),
    staleTime: 60_000,
  });

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={t.bookingFlow.selectSlotTitle}
        subtitle={
          selectedStaff
            ? `${selectedStaff.displayName}`
            : t.bookingFlow.stylistAuto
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

      <View style={styles.body}>
        {availabilityQuery.isPending || availabilityQuery.isFetching ? (
          <SlotGridSkeleton />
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
          <ScrollView
            contentContainerStyle={styles.centerFill}
            refreshControl={
              <RefreshControl
                tintColor={colors.brand}
                colors={[colors.brand]}
                progressBackgroundColor={colors.surface}
                refreshing={availabilityQuery.isRefetching}
                onRefresh={() => {
                  void availabilityQuery.refetch();
                }}
              />
            }
          >
            <EmptyState
              icon={
                <CalendarRemove size={28} color={colors.brand} variant="Bulk" />
              }
              title={t.bookingFlow.noSlotsTitle}
              description={t.bookingFlow.noSlotsDesc}
            />
            <View style={styles.emptyActionsStack}>
              {nextAvailableDayQuery.data ? (
                <Button
                  variant="brand"
                  size="md"
                  label={`Chuyển sang ${nextAvailableDayQuery.data.label} (${nextAvailableDayQuery.data.firstSlot})`}
                  rightIcon={
                    <ArrowRight size={16} color={colors.white} variant="Linear" />
                  }
                  onPress={() =>
                    handleSelectDate(nextAvailableDayQuery.data!.dateStr)
                  }
                />
              ) : null}
              <Button
                variant={nextAvailableDayQuery.data ? 'secondary' : 'brand'}
                size="md"
                label={
                  waitlistMutation.isPending
                    ? t.bookingFlow.joiningWaitlistBtn
                    : t.bookingFlow.joinWaitlistBtn
                }
                loading={waitlistMutation.isPending}
                onPress={() => {
                  if (authStatus !== 'authenticated') {
                    navigation.navigate('Login');
                    return;
                  }
                  waitlistMutation.mutate();
                }}
              />
            </View>
          </ScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={styles.slotsScroll}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                tintColor={colors.brand}
                colors={[colors.brand]}
                progressBackgroundColor={colors.surface}
                refreshing={availabilityQuery.isRefetching}
                onRefresh={() => {
                  void availabilityQuery.refetch();
                }}
              />
            }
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
      </View>

      <StickyFooterBar>
        <Button
          variant="brand"
          label={
            selectedSlot
              ? t.bookingFlow.confirmSlotBtn(selectedSlot.localStartTime)
              : t.bookingFlow.pickSlotHint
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

const createStyles = (colors: AppColorPalette, isDark: boolean) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  centerFill: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 16,
  },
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
    borderWidth: isDark ? HAIRLINE : 0,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...shadows.soft,
  },
  dateChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateWeekday: { fontSize: 11.5, fontWeight: '600', color: colors.textSecondary },
  dateNumber: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dateMonth: { fontSize: 11, color: colors.textMuted },
  dateTextActive: { color: colors.primaryForeground },
  dateMonthActive: {
    color: isDark ? '#B84A24' : colors.brandLight,
    fontWeight: '600',
  },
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
    borderWidth: isDark ? HAIRLINE : 0,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...shadows.soft,
  },
  slotCellActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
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
  emptyActionsStack: {
    width: '100%',
    maxWidth: 292,
    alignSelf: 'center',
    gap: 10,
    marginTop: 4,
  },
});
