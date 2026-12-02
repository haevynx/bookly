import React, { useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarAdd,
  CloseCircle,
  MessageText,
  Refresh2,
  Routing2,
  Star1,
} from 'iconsax-react-nativejs';
import { BookingStatus } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { ApiClientError } from '../../shared/api/httpClient';
import { reviewsApi } from '../../shared/api/reviewsApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { BookingQrCode } from '../../shared/components/BookingQrCode';
import { addBookingToCalendar } from '../../shared/utils/calendar';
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
import { useI18n } from '../../shared/i18n';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, spacing } from '../../shared/theme/tokens';
import {
  formatDuration,
  formatIsoDateTime,
  formatVnd,
  getBookingStatusMeta,
} from '../../shared/utils/format';
import { promptOpenMaps } from '../../shared/utils/maps';
import { canRebookBooking, rebookFromBooking } from '../../shared/utils/rebook';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingDetail'>;

export function BookingDetailScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { bookingId } = route.params;
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const queryClient = useQueryClient();
  const [showCancelSheet, setShowCancelSheet] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [rebooking, setRebooking] = useState(false);
  const [showReviewSheet, setShowReviewSheet] = useState(false);
  const [branchRating, setBranchRating] = useState(5);
  const [staffRating, setStaffRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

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

  const reviewMutation = useMutation({
    mutationFn: () =>
      reviewsApi.createReview(bookingId, {
        branchRating,
        staffRating,
        comment: reviewComment.trim() || undefined,
      }),
    onSuccess: () => {
      setShowReviewSheet(false);
      setReviewComment('');
      void queryClient.invalidateQueries({ queryKey: ['booking', bookingId] });
      void queryClient.invalidateQueries({ queryKey: ['branchReviews'] });
      void queryClient.invalidateQueries({ queryKey: ['branch'] });
      void queryClient.invalidateQueries({ queryKey: ['businesses'] });
      Alert.alert(
        'Cảm ơn bạn đã đánh giá!',
        'Nhận xét của bạn giúp cộng đồng Bookly chọn tiệm dễ dàng hơn.',
      );
    },
  });

  const booking = detailQuery.data;
  const canModify =
    booking &&
    (booking.status === BookingStatus.PENDING ||
      booking.status === BookingStatus.CONFIRMED);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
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
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
              refreshing={detailQuery.isRefetching}
              onRefresh={() => {
                void detailQuery.refetch();
              }}
            />
          }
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
              <AnimatedPressable
                style={styles.mapQuickBtn}
                onPress={() =>
                  promptOpenMaps({
                    label: booking.branch.name,
                    addressLine: booking.branch.addressLine,
                    district: booking.branch.district,
                    city: booking.branch.city,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Chỉ đường trên bản đồ"
              >
                <Routing2 size={15} color={colors.brand} variant="Bold" />
                <Text style={styles.mapQuickText}>
                  Chỉ đường (Apple Maps / Google Maps)
                </Text>
              </AnimatedPressable>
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
              {(booking.discountAmount ?? 0) > 0 ? (
                <View style={styles.row}>
                  <Text style={styles.label}>
                    Mã ưu đãi ({booking.voucherCodeSnapshot ?? 'Voucher'})
                  </Text>
                  <Text style={styles.discountValue}>
                    -{formatVnd(booking.discountAmount ?? 0)}
                  </Text>
                </View>
              ) : null}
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

          {canModify || booking.status === BookingStatus.IN_PROGRESS ? (
            <>
              <SectionLabel title="Thẻ Check-in QR & Lịch hẹn" />
              <FadeInView delay={65}>
                <Card style={styles.card}>
                  <BookingQrCode
                    value={booking.bookingCode}
                    caption={
                      booking.checkedInAt
                        ? `Đã check-in lúc ${formatIsoDateTime(booking.checkedInAt)}`
                        : 'Đưa mã QR này cho lễ tân tại cửa hàng để check-in nhanh'
                    }
                  />
                  <Button
                    label="Thêm vào Lịch điện thoại"
                    variant="secondary"
                    leftIcon={
                      <CalendarAdd
                        size={17}
                        color={colors.textPrimary}
                        variant="Linear"
                      />
                    }
                    onPress={() => {
                      void addBookingToCalendar(booking);
                    }}
                  />
                </Card>
              </FadeInView>
            </>
          ) : null}

          {booking.status === BookingStatus.COMPLETED ? (
            <>
              <SectionLabel title="Đánh giá trải nghiệm" />
              <FadeInView delay={80}>
                {booking.review ? (
                  <Card style={styles.card}>
                    <View style={styles.reviewStarsLine}>
                      <Text style={styles.label}>
                        Chi nhánh: {booking.review.branchRating}★
                      </Text>
                      <Text style={styles.label}>
                        Chuyên viên: {booking.review.staffRating}★
                      </Text>
                    </View>
                    {booking.review.comment ? (
                      <Text style={styles.reviewBodyText}>
                        “{booking.review.comment}”
                      </Text>
                    ) : null}
                    {booking.review.ownerReply ? (
                      <View style={styles.replyCard}>
                        <View style={styles.replyTitleRow}>
                          <MessageText
                            size={14}
                            color={colors.brand}
                            variant="Bulk"
                          />
                          <Text style={styles.replyTitleText}>
                            Phản hồi từ cửa hàng
                          </Text>
                        </View>
                        <Text style={styles.hint}>
                          {booking.review.ownerReply}
                        </Text>
                      </View>
                    ) : null}
                  </Card>
                ) : (
                  <Card style={styles.card}>
                    <Text style={styles.hint}>
                      Dịch vụ đã hoàn tất! Chia sẻ đánh giá về chi nhánh và
                      chuyên viên {booking.staff.displayName}.
                    </Text>
                    <Button
                      label="Viết đánh giá ngay"
                      variant="secondary"
                      leftIcon={
                        <Star1 size={17} color="#F59E0B" variant="Bold" />
                      }
                      onPress={() => {
                        reviewMutation.reset();
                        setBranchRating(5);
                        setStaffRating(5);
                        setReviewComment('');
                        setShowReviewSheet(true);
                      }}
                    />
                  </Card>
                )}
              </FadeInView>
            </>
          ) : null}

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
          ) : canRebookBooking(booking.status) ? (
            <>
              <SectionLabel title={t.appointments.rebookSectionTitle} />
              <FadeInView delay={85}>
                <Card style={styles.card}>
                  <Text style={styles.hint}>{t.appointments.rebookHint}</Text>
                  <Button
                    label={t.appointments.rebook}
                    loading={rebooking}
                    onPress={() => {
                      if (rebooking) return;
                      setRebooking(true);
                      void rebookFromBooking(booking, navigation).finally(() => {
                        setRebooking(false);
                      });
                    }}
                  />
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

      {/* Verified Review Bottom Sheet */}
      <BottomSheetModal
        visible={showReviewSheet}
        title="Đánh giá dịch vụ"
        onClose={() => {
          if (!reviewMutation.isPending) {
            setShowReviewSheet(false);
          }
        }}
      >
        {reviewMutation.error ? (
          <ErrorBanner
            message={
              reviewMutation.error instanceof ApiClientError
                ? reviewMutation.error.message
                : reviewMutation.error.message
            }
          />
        ) : null}

        <View style={styles.starPickerGroup}>
          <Text style={styles.starPickerLabel}>
            Chất lượng chi nhánh ({branchRating}/5)
          </Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <AnimatedPressable
                key={`br-${star}`}
                onPress={() => setBranchRating(star)}
                style={styles.starBtn}
                accessibilityRole="button"
                accessibilityLabel={`Chấm chi nhánh ${star} sao`}
              >
                <Star1
                  size={30}
                  color={star <= branchRating ? '#F59E0B' : colors.borderStrong}
                  variant={star <= branchRating ? 'Bold' : 'Linear'}
                />
              </AnimatedPressable>
            ))}
          </View>
        </View>

        <View style={styles.starPickerGroup}>
          <Text style={styles.starPickerLabel}>
            Tay nghề chuyên viên {booking?.staff.displayName} ({staffRating}/5)
          </Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <AnimatedPressable
                key={`st-${star}`}
                onPress={() => setStaffRating(star)}
                style={styles.starBtn}
                accessibilityRole="button"
                accessibilityLabel={`Chấm chuyên viên ${star} sao`}
              >
                <Star1
                  size={30}
                  color={star <= staffRating ? '#F59E0B' : colors.borderStrong}
                  variant={star <= staffRating ? 'Bold' : 'Linear'}
                />
              </AnimatedPressable>
            ))}
          </View>
        </View>

        <InputField
          label="Nhận xét của bạn (tùy chọn)"
          value={reviewComment}
          onChangeText={setReviewComment}
          placeholder="Chia sẻ cảm nhận về kiểu tóc, không gian và thái độ phục vụ..."
          multiline
        />

        <View style={styles.actionGroup}>
          <Button
            label="Gửi đánh giá"
            variant="brand"
            loading={reviewMutation.isPending}
            onPress={() => reviewMutation.mutate()}
          />
          <Button
            label="Để sau"
            variant="secondary"
            disabled={reviewMutation.isPending}
            onPress={() => setShowReviewSheet(false)}
          />
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColorPalette) =>
  StyleSheet.create({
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
  discountValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.success,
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
  mapQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: colors.brandSurface,
    marginTop: 2,
  },
  mapQuickText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.brand,
  },
  reviewStarsLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewBodyText: {
    fontSize: 14.5,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  replyCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: 10,
    gap: 4,
  },
  replyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  replyTitleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.brand,
  },
  starPickerGroup: {
    gap: 8,
  },
  starPickerLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  starRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  starBtn: {
    padding: 4,
  },
});
