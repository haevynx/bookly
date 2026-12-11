import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight2,
  Calendar,
  Clock,
  LoginCurve,
  Refresh2,
  Scissor,
  WifiSquare,
} from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import type { BookingDetailItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
  PriceDisplay,
  SegmentedControl,
  StatusBadge,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  HAIRLINE,
  radii,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';
import {
  formatIsoDateTime,
  getBookingStatusMeta,
} from '../../shared/utils/format';
import { canRebookBooking, rebookFromBooking } from '../../shared/utils/rebook';
import {
  loadOfflineBookings,
  saveOfflineBookings,
} from '../../shared/storage/offlineBookingCache';

export function MyAppointmentsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { t } = useI18n();
  const authStatus = useAuthStore((s) => s.status);
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [rebookingId, setRebookingId] = useState<string | null>(null);
  const [offlineBookings, setOfflineBookings] = useState<BookingDetailItem[]>(
    [],
  );

  useEffect(() => {
    void loadOfflineBookings().then((cached) => {
      if (cached?.bookings?.length) {
        setOfflineBookings(cached.bookings);
      }
    });
  }, []);

  const handleRebook = async (booking: BookingDetailItem) => {
    if (rebookingId) return;
    setRebookingId(booking.id);
    try {
      await rebookFromBooking(booking, navigation);
    } finally {
      setRebookingId(null);
    }
  };

  const appointmentScopes = [
    { key: 'upcoming' as const, label: t.appointments.upcoming },
    { key: 'past' as const, label: t.appointments.past },
  ];

  const query = useQuery({
    queryKey: ['myBookings', scope],
    queryFn: async () => {
      const res = await bookingsApi.listMyBookings({
        scope,
        page: 1,
        limit: 30,
      });
      if (scope === 'upcoming') {
        setOfflineBookings(res.data);
        void saveOfflineBookings(res.data);
      }
      return res;
    },
    enabled: authStatus === 'authenticated',
  });

  const showingOfflineFallback =
    query.isError && scope === 'upcoming' && offlineBookings.length > 0;
  const listData = showingOfflineFallback
    ? offlineBookings
    : (query.data?.data ?? []);

  const renderItem = ({
    item,
    index,
  }: {
    item: BookingDetailItem;
    index: number;
  }) => {
    const statusMeta = getBookingStatusMeta(item.status);
    return (
      <FadeInView delay={Math.min(index * 40, 160)}>
        <AnimatedPressable
          onPress={() =>
            navigation.navigate('BookingDetail', { bookingId: item.id })
          }
          accessibilityRole="button"
          accessibilityLabel={`Xem lịch hẹn ${item.bookingCode} tại ${item.branch.name}`}
        >
          <Card style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={[styles.code, { color: colors.brand }]}>
                {item.bookingCode}
              </Text>
              <StatusBadge
                label={statusMeta.label}
                color={statusMeta.color}
                backgroundColor={statusMeta.backgroundColor}
              />
            </View>

            <Text style={[styles.branchName, { color: colors.textPrimary }]}>
              {item.branch.name}
            </Text>

            <View style={styles.detailRow}>
              <Clock size={14} color={colors.brand} variant="Bulk" />
              <Text style={[styles.time, { color: colors.textPrimary }]}>
                {formatIsoDateTime(item.startAt)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Scissor size={14} color={colors.textMuted} variant="Linear" />
              <Text
                style={[styles.meta, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {item.staff.displayName} ·{' '}
                {item.items.map((i) => i.serviceName).join(', ')}
              </Text>
            </View>

            <View
              style={[
                styles.cardFooter,
                { borderTopColor: colors.separator },
              ]}
            >
              <PriceDisplay amount={item.totalPriceAmount} />
              <View style={styles.footerActions}>
                {canRebookBooking(item.status) ? (
                  <AnimatedPressable
                    onPress={() => {
                      void handleRebook(item);
                    }}
                    disabled={rebookingId !== null}
                    style={[
                      styles.rebookChip,
                      { backgroundColor: colors.brandSurface },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.appointments.rebook} ${item.branch.name}`}
                  >
                    {rebookingId === item.id ? (
                      <ActivityIndicator size="small" color={colors.brand} />
                    ) : (
                      <>
                        <Refresh2
                          size={13}
                          color={colors.brand}
                          variant="Linear"
                        />
                        <Text
                          style={[styles.rebookChipText, { color: colors.brand }]}
                        >
                          {t.appointments.rebook}
                        </Text>
                      </>
                    )}
                  </AnimatedPressable>
                ) : null}
                <View style={styles.detailCta}>
                  <Text style={[styles.detailCtaText, { color: colors.brand }]}>
                    {t.appointments.detail}
                  </Text>
                  <ArrowRight2 size={14} color={colors.brand} variant="Linear" />
                </View>
              </View>
            </View>
          </Card>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <LargeTitleHeader
        title={t.appointments.title}
        subtitle={t.appointments.subtitle}
      />

      {authStatus !== 'authenticated' ? (
        <View style={styles.padded}>
          <Card>
            <EmptyState
              icon={
                <LoginCurve size={26} color={colors.brand} variant="Bulk" />
              }
              title={t.appointments.guestTitle}
              description={t.appointments.guestDesc}
              actionLabel={t.appointments.loginNow}
              onAction={() => navigation.navigate('Login')}
            />
          </Card>
        </View>
      ) : (
        <>
          <View style={styles.segmentWrap}>
            <SegmentedControl
              options={appointmentScopes}
              value={scope}
              onChange={setScope}
            />
          </View>

          {query.isLoading ? (
            <CardSkeletonList count={3} />
          ) : query.isError && !showingOfflineFallback ? (
            <View style={styles.padded}>
              <ErrorBanner
                message={query.error.message}
                onRetry={() => {
                  void query.refetch();
                }}
              />
            </View>
          ) : (
            <FlatList
              data={listData}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              ListHeaderComponent={
                showingOfflineFallback ? (
                  <View
                    style={[
                      styles.offlineBanner,
                      {
                        backgroundColor: colors.warningSurface,
                        borderColor: `${colors.warning}44`,
                      },
                    ]}
                  >
                    <WifiSquare size={16} color={colors.warning} variant="Bold" />
                    <Text
                      style={[
                        styles.offlineBannerText,
                        { color: colors.textPrimary },
                      ]}
                    >
                      Chế độ ngoại tuyến — Đang hiển thị lịch đã lưu. Chạm vào lịch
                      để mở mã QR check-in.
                    </Text>
                  </View>
                ) : undefined
              }
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  tintColor={colors.brand}
                  refreshing={query.isRefetching}
                  onRefresh={() => {
                    void query.refetch();
                  }}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon={
                    <Calendar size={26} color={colors.brand} variant="Bulk" />
                  }
                  title={
                    scope === 'upcoming'
                      ? t.appointments.emptyUpcoming
                      : t.appointments.emptyPast
                  }
                  description={t.appointments.emptyDesc}
                />
              }
            />
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  padded: { padding: spacing.md },
  segmentWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    gap: 12,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
  },
  card: { gap: 8 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  code: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  branchName: { fontSize: 16.5, fontWeight: '700' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: {
    fontSize: 13.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  meta: { flex: 1, fontSize: 13 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rebookChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 30,
    minWidth: 74,
    paddingHorizontal: 11,
    borderRadius: radii.full,
  },
  rebookChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  detailCta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  detailCtaText: { fontSize: 13.5, fontWeight: '600' },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: HAIRLINE,
    marginBottom: 4,
  },
  offlineBannerText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
});
