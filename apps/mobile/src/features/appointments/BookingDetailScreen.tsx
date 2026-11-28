import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CloseCircle, Refresh2 } from 'iconsax-react-nativejs';
import { BookingStatus } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { ApiClientError } from '../../shared/api/httpClient';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import {
  BottomSheetModal,
  Button,
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  InputField,
  PriceDisplay,
  ScreenHeader,
  SectionLabel,
  StatusBadge,
} from '../../shared/components/ui';
import { colors, HAIRLINE, spacing } from '../../shared/theme/tokens';
import {
  formatDuration,
  formatIsoDateTime,
  formatVnd,
  getBookingStatusMeta,
} from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingDetail'>;

export function BookingDetailScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { bookingId } = route.params;
  const queryClient = useQueryClient();
  const [showCancelSheet, setShowCancelSheet] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const detailQuery = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => bookingsApi.getBookingDetail(bookingId),
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      bookingsApi.cancelBooking(bookingId, cancelReason.trim() || undefined),
    onSuccess: (updated) => {
      queryClient.setQueryData(['booking', bookingId], updated);
      void queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      void queryClient.invalidateQueries({ queryKey: ['availability'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setShowCancelSheet(false);
      setCancelReason('');
      Alert.alert('Đã hủy lịch hẹn', 'Khung giờ của bạn đã được giải phóng.');
    },
  });

  const booking = detailQuery.data;
  const canModify =
    booking &&
    (booking.status === BookingStatus.PENDING ||
      booking.status === BookingStatus.CONFIRMED);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenHeader
        title={booking?.bookingCode ?? 'Chi tiết lịch hẹn'}
        subtitle={booking?.branch.name}
        onBack={() => navigation.goBack()}
      />

      {detailQuery.isLoading ? (
        <CardSkeletonList count={3} />
      ) : detailQuery.isError ? (
        <View style={styles.padded}>
          <ErrorBanner
            message={detailQuery.error.message}
            onRetry={() => {
              void detailQuery.refetch();
            }}
          />
        </View>
      ) : !booking ? (
        <EmptyState title="Không tìm thấy lịch hẹn" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
        >
          <SectionLabel title="Thông tin lịch hẹn" />
          <FadeInView delay={0}>
            <Card style={styles.card}>
              <View style={styles.headerRow}>
                <Text style={styles.label}>Trạng thái</Text>
                <StatusBadge {...getBookingStatusMeta(booking.status)} />
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text style={styles.label}>Thời gian</Text>
                <Text style={styles.value}>
                  {formatIsoDateTime(booking.startAt)}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Chi nhánh</Text>
                <Text style={styles.value}>{booking.branch.name}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Địa chỉ</Text>
                <Text style={styles.value}>
                  {booking.branch.addressLine}, {booking.branch.district}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Chuyên viên</Text>
                <Text style={styles.value}>{booking.staff.displayName}</Text>
              </View>
              {booking.customerNote ? (
                <View style={styles.row}>
                  <Text style={styles.label}>Ghi chú</Text>
                  <Text style={styles.value}>{booking.customerNote}</Text>
                </View>
              ) : null}
              {booking.cancellationReason ? (
                <View style={styles.row}>
                  <Text style={styles.label}>Lý do hủy/từ chối</Text>
                  <Text style={styles.dangerValue}>
                    {booking.cancellationReason}
                  </Text>
                </View>
              ) : null}
            </Card>
          </FadeInView>

          <SectionLabel title="Dịch vụ đã đặt" />
          <FadeInView delay={45}>
            <Card style={styles.card}>
              {booking.items.map((item) => (
                <View key={item.id} style={styles.row}>
                  <Text style={styles.serviceName}>
                    {item.serviceName} ({formatDuration(item.durationMinutes)})
                  </Text>
                  <PriceDisplay amount={item.unitPrice} />
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text style={styles.totalLabel}>
                  Tổng cộng ({formatDuration(booking.totalDurationMinutes)})
                </Text>
                <Text style={styles.totalValue}>
                  {formatVnd(booking.totalPriceAmount)}
                </Text>
              </View>
            </Card>
          </FadeInView>

          {canModify ? (
            <>
              <SectionLabel title="Thao tác lịch hẹn" />
              <FadeInView delay={85}>
                <Card style={styles.card}>
                  <Text style={styles.hint}>
                    Miễn phí đổi hoặc hủy trước giờ hẹn ít nhất{' '}
                    {booking.branch.cancellationDeadlineMinutes} phút.
                  </Text>

                  <View style={styles.actionGroup}>
                    <Button
                      label="Đổi ngày / khung giờ"
                      variant="secondary"
                      leftIcon={
                        <Refresh2
                          size={17}
                          color={colors.textPrimary}
                          variant="Linear"
                        />
                      }
                      onPress={() =>
                        navigation.navigate('RescheduleBooking', { booking })
                      }
                    />
                    <Button
                      label="Hủy lịch hẹn"
                      variant="danger"
                      leftIcon={
                        <CloseCircle
                          size={17}
                          color={colors.white}
                          variant="Linear"
                        />
                      }
                      onPress={() => setShowCancelSheet(true)}
                    />
                  </View>
                </Card>
              </FadeInView>
            </>
          ) : null}

          <SectionLabel title="Lịch sử trạng thái" />
          <FadeInView delay={120}>
            <Card style={styles.card}>
              {booking.statusHistories.map((h) => (
                <View key={h.id} style={styles.historyRow}>
                  <Text style={styles.historyStatus}>
                    {getBookingStatusMeta(h.toStatus).label}
                  </Text>
                  <Text style={styles.historyMeta}>
                    {formatIsoDateTime(h.createdAt)}
                    {h.reason ? ` · ${h.reason}` : ''}
                  </Text>
                </View>
              ))}
            </Card>
          </FadeInView>
        </ScrollView>
      )}

      {/* Cancel Booking Confirmation Bottom Sheet */}
      <BottomSheetModal
        visible={showCancelSheet}
        title="Hủy lịch hẹn"
        onClose={() => {
          if (!cancelMutation.isPending) {
            setShowCancelSheet(false);
          }
        }}
      >
        <Text style={styles.sheetDesc}>
          Khung giờ đã đặt sẽ được mở lại cho khách hàng khác ngay sau khi hủy.
        </Text>

        {cancelMutation.error ? (
          <ErrorBanner
            message={
              cancelMutation.error instanceof ApiClientError
                ? cancelMutation.error.message
                : cancelMutation.error.message
            }
          />
        ) : null}

        <InputField
          label="Lý do hủy (tùy chọn)"
          value={cancelReason}
          onChangeText={setCancelReason}
          placeholder="VD: Bận việc đột xuất"
        />

        <View style={styles.actionGroup}>
          <Button
            label="Xác nhận hủy lịch"
            variant="danger"
            loading={cancelMutation.isPending}
            onPress={() => cancelMutation.mutate()}
          />
          <Button
            label="Giữ lại lịch hẹn"
            variant="secondary"
            disabled={cancelMutation.isPending}
            onPress={() => setShowCancelSheet(false)}
          />
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  padded: { padding: spacing.md },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  card: { gap: 10 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: { fontSize: 14, color: colors.textSecondary },
  value: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'right',
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  dangerValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.danger,
    textAlign: 'right',
    flex: 1,
  },
  serviceName: { flex: 1, fontSize: 14.5, color: colors.textPrimary },
  divider: {
    height: HAIRLINE,
    backgroundColor: colors.separator,
    marginVertical: 2,
  },
  totalLabel: { fontSize: 14.5, fontWeight: '700', color: colors.textPrimary },
  totalValue: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  hint: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  sheetDesc: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  actionGroup: { gap: spacing.sm, marginTop: 4 },
  historyRow: {
    borderLeftWidth: 2,
    borderLeftColor: colors.brand,
    paddingLeft: 10,
    gap: 2,
  },
  historyStatus: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  historyMeta: { fontSize: 12.5, color: colors.textSecondary },
});
