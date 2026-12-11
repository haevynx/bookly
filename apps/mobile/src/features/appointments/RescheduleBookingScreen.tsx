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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarRemove,
  Moon,
  Sun1,
  SunFog,
  TickCircle,
} from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { ApiClientError } from '../../shared/api/httpClient';
import type { AvailabilitySlot } from '../../shared/api/types';
import { AnimatedPressable } from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  EmptyState,
  ErrorBanner,
  ScreenHeader,
  SlotGridSkeleton,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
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
import { getUpcomingLocalDates } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'RescheduleBooking'>;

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

export function RescheduleBookingScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { booking } = route.params;
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const queryClient = useQueryClient();
  const dates = useMemo(() => getUpcomingLocalDates(14), []);
  const [activeDate, setActiveDate] = useState(dates[0].dateStr);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(
    null,
  );

  const serviceIds = booking.items.map((i) => i.serviceId);

  const availabilityQuery = useQuery({
    queryKey: [
      'availability',
      'reschedule',
      booking.branch.id,
      activeDate,
      serviceIds,
      booking.staff.id,
    ],
    queryFn: () =>
      bookingsApi.getAvailability({
        branchId: booking.branch.id,
        date: activeDate,
        serviceIds,
        staffId: booking.staff.id,
      }),
    staleTime: 0,
  });

  const rescheduleMutation = useMutation({
    mutationFn: () =>
      bookingsApi.rescheduleBooking(booking.id, {
        startAt: selectedSlot!.startAt,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['booking', booking.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      void queryClient.invalidateQueries({ queryKey: ['availability'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      Alert.alert('Đổi lịch thành công', 'Lịch hẹn của bạn đã được cập nhật.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.statusCode === 409) {
        setSelectedSlot(null);
        void availabilityQuery.refetch();
        Alert.alert('Khung giờ mới đã kín', err.message);
      }
    },
  });

  const periodGroups = useMemo(
    () => groupSlotsByPeriod(availabilityQuery.data?.slots ?? [], colors.brand),
    [availabilityQuery.data?.slots, colors.brand],
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t.bookingFlow.rescheduleTitle}
        subtitle={`${booking.bookingCode} · ${booking.staff.displayName}`}
        onBack={() => navigation.goBack()}
      />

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
                onPress={() => {
                  setActiveDate(d.dateStr);
                  setSelectedSlot(null);
                }}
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

      {rescheduleMutation.error &&
      !(
        rescheduleMutation.error instanceof ApiClientError &&
        rescheduleMutation.error.statusCode === 409
      ) ? (
        <View style={styles.padded}>
          <ErrorBanner message={rescheduleMutation.error.message} />
        </View>
      ) : null}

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
                <CalendarRemove size={26} color={colors.brand} variant="Bulk" />
              }
              title="Không còn khung giờ trống trong ngày này"
              description="Hãy chọn ngày khác để đổi lịch hẹn."
            />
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
                    const active = selectedSlot?.startAt === slot.startAt;
                    return (
                      <AnimatedPressable
                        key={slot.startAt}
                        style={[
                          styles.slotCell,
                          active && styles.slotCellActive,
                        ]}
                        onPress={() => setSelectedSlot(slot)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text
                          style={[
                            styles.slotTime,
                            active && styles.slotTimeActive,
                          ]}
                          numberOfLines={1}
                        >
                          {slot.localStartTime}
                        </Text>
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
              ? t.bookingFlow.rescheduleConfirm(selectedSlot.localStartTime)
              : t.bookingFlow.reschedulePickHint
          }
          leftIcon={
            selectedSlot ? (
              <TickCircle size={18} color={colors.white} variant="Bold" />
            ) : undefined
          }
          disabled={!selectedSlot}
          loading={rescheduleMutation.isPending}
          onPress={() => rescheduleMutation.mutate()}
        />
      </StickyFooterBar>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColorPalette, isDark: boolean) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  centerFill: { flexGrow: 1, justifyContent: 'center' },
  padded: { padding: spacing.md },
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
  slotsScroll: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    gap: 18,
    paddingBottom: spacing.xl,
  },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slotCell: {
    width: '31%',
    paddingVertical: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: isDark ? HAIRLINE : 0,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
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
  slotTimeActive: { color: colors.white },
});
