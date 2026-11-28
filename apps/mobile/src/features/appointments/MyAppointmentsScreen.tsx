import React, { useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight2,
  Calendar,
  Clock,
  LoginCurve,
  Scissor,
} from 'iconsax-react-nativejs';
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
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  colors,
  HAIRLINE,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';
import {
  formatIsoDateTime,
  getBookingStatusMeta,
} from '../../shared/utils/format';

const APPOINTMENT_SCOPES = [
  { key: 'upcoming' as const, label: 'Sắp tới' },
  { key: 'past' as const, label: 'Lịch sử' },
];

export function MyAppointmentsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const authStatus = useAuthStore((s) => s.status);
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');

  const query = useQuery({
    queryKey: ['myBookings', scope],
    queryFn: () => bookingsApi.listMyBookings({ scope, page: 1, limit: 30 }),
    enabled: authStatus === 'authenticated',
  });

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
              <Text style={styles.code}>{item.bookingCode}</Text>
              <StatusBadge
                label={statusMeta.label}
                color={statusMeta.color}
                backgroundColor={statusMeta.backgroundColor}
              />
            </View>

            <Text style={styles.branchName}>{item.branch.name}</Text>

            <View style={styles.detailRow}>
              <Clock size={14} color={colors.brand} variant="Bulk" />
              <Text style={styles.time}>{formatIsoDateTime(item.startAt)}</Text>
            </View>

            <View style={styles.detailRow}>
              <Scissor size={14} color={colors.textMuted} variant="Linear" />
              <Text style={styles.meta} numberOfLines={1}>
                Thợ: {item.staff.displayName} ·{' '}
                {item.items.map((i) => i.serviceName).join(', ')}
              </Text>
            </View>

            <View style={styles.cardFooter}>
              <PriceDisplay amount={item.totalPriceAmount} />
              <View style={styles.detailCta}>
                <Text style={styles.detailCtaText}>Chi tiết</Text>
                <ArrowRight2 size={14} color={colors.brand} variant="Linear" />
              </View>
            </View>
          </Card>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LargeTitleHeader
        title="Lịch hẹn"
        subtitle="Theo dõi lịch sắp tới và lịch sử sử dụng dịch vụ"
      />

      {authStatus !== 'authenticated' ? (
        <View style={styles.padded}>
          <Card>
            <EmptyState
              icon={
                <LoginCurve size={26} color={colors.brand} variant="Bulk" />
              }
              title="Đăng nhập để xem lịch hẹn"
              description="Các lịch hẹn sắp tới và lịch sử cắt tóc của bạn sẽ hiển thị tại đây."
              actionLabel="Đăng nhập ngay"
              onAction={() => navigation.navigate('Login')}
            />
          </Card>
        </View>
      ) : (
        <>
          <View style={styles.segmentWrap}>
            <SegmentedControl
              options={APPOINTMENT_SCOPES}
              value={scope}
              onChange={setScope}
            />
          </View>

          {query.isLoading ? (
            <CardSkeletonList count={3} />
          ) : query.isError ? (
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
              data={query.data?.data ?? []}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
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
                      ? 'Chưa có lịch hẹn sắp tới'
                      : 'Chưa có lịch sử đặt hẹn'
                  }
                  description="Khám phá các Barber Shop & Hair Salon để đặt lịch ngay."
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
  safeArea: { flex: 1, backgroundColor: colors.background },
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
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  branchName: { fontSize: 16.5, fontWeight: '700', color: colors.textPrimary },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  meta: { flex: 1, fontSize: 13, color: colors.textSecondary },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
    borderTopColor: colors.separator,
  },
  detailCta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  detailCtaText: { fontSize: 13.5, fontWeight: '600', color: colors.brand },
});
