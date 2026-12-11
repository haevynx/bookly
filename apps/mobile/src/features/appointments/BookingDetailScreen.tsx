import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import { Alert } from '../../shared/components/AlertDialog';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarAdd,
  Camera,
  CloseCircle,
  MessageText,
  Refresh2,
  Routing2,
  Star1,
  WifiSquare,
} from '../../shared/components/Icons';
import { BookingStatus } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { chatApi } from '../../shared/api/chatApi';
import { ApiClientError } from '../../shared/api/httpClient';
import { reviewsApi } from '../../shared/api/reviewsApi';
import type { BookingDetailItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { BookingQrCode } from '../../shared/components/BookingQrCode';
import {
  type LightboxPhoto,
  PhotoLightboxModal,
} from '../../shared/components/PhotoLightboxModal';
import { addBookingToCalendar } from '../../shared/utils/calendar';
import { resolveMediaUrl } from '../../shared/utils/media';
import {
  requestCameraPermission,
  requestPhotoLibraryPermission,
} from '../../shared/utils/permissions';
import {
  loadOfflineBookingById,
  upsertOfflineBooking,
} from '../../shared/storage/offlineBookingCache';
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
  const [reviewPhotoUrls, setReviewPhotoUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [offlineFallback, setOfflineFallback] = useState<{
    booking: BookingDetailItem;
    updatedAt: string;
  } | null>(null);
  const [lightboxPhotos, setLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [showLightbox, setShowLightbox] = useState(false);

  useEffect(() => {
    void loadOfflineBookingById(bookingId).then((cached) => {
      if (cached) setOfflineFallback(cached);
    });
  }, [bookingId]);

  const detailQuery = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: async () => {
      const data = await bookingsApi.getBookingDetail(bookingId);
      void upsertOfflineBooking(data);
      return data;
    },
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
        ...(reviewPhotoUrls.length > 0 ? { photoUrls: reviewPhotoUrls } : {}),
      }),
    onSuccess: () => {
      setShowReviewSheet(false);
      setReviewComment('');
      setReviewPhotoUrls([]);
      void queryClient.invalidateQueries({ queryKey: ['booking', bookingId] });
      void queryClient.invalidateQueries({ queryKey: ['branchReviews'] });
      void queryClient.invalidateQueries({ queryKey: ['branch'] });
      void queryClient.invalidateQueries({ queryKey: ['businesses'] });
      Alert.alert(
        'Cảm ơn bạn đã đánh giá!',
        'Nhận xét và hình ảnh của bạn giúp cộng đồng Bookly chọn tiệm dễ dàng hơn.',
      );
    },
  });

  const handleReviewPhotoPicked = async (response: ImagePickerResponse) => {
    if (response.didCancel || !response.assets?.[0]?.base64) return;
    const asset = response.assets[0];
    const mime =
      asset.type === 'image/png' || asset.type === 'image/webp'
        ? asset.type
        : 'image/jpeg';
    setUploadingPhoto(true);
    try {
      const uploaded = await reviewsApi.uploadReviewPhoto(
        `data:${mime};base64,${asset.base64}`,
      );
      setReviewPhotoUrls((prev) => [...prev, uploaded.url].slice(0, 3));
    } catch (err) {
      Alert.alert(
        'Chưa thể tải ảnh',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddReviewPhoto = () => {
    if (reviewPhotoUrls.length >= 3 || uploadingPhoto) return;
    const opts = {
      mediaType: 'photo' as const,
      includeBase64: true,
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 0.8 as const,
      selectionLimit: 1,
    };
    Alert.alert('Thêm ảnh đánh giá', 'Chọn ảnh kiểu tóc thực tế (tối đa 3 ảnh)', [
      {
        text: 'Chọn từ thư viện',
        onPress: () => {
          void (async () => {
            const ok = await requestPhotoLibraryPermission();
            if (ok) {
              void launchImageLibrary(opts, (r) => {
                void handleReviewPhotoPicked(r);
              });
            }
          })();
        },
      },
      {
        text: 'Chụp ảnh mới',
        onPress: () => {
          void (async () => {
            const ok = await requestCameraPermission();
            if (ok) {
              void launchCamera(opts, (r) => {
                void handleReviewPhotoPicked(r);
              });
            }
          })();
        },
      },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const handleOpenChat = async () => {
    if (!booking || openingChat) return;
    setOpeningChat(true);
    try {
      const conv = await chatApi.openConversation({
        branchId: booking.branch.id,
        bookingId: booking.id,
      });
      navigation.navigate('ChatThread', {
        conversationId: conv.id,
        branchName: conv.branchName,
        businessName: conv.businessName,
      });
    } catch (err) {
      Alert.alert(
        'Chưa thể mở hội thoại',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setOpeningChat(false);
    }
  };

  const showingOffline = detailQuery.isError && Boolean(offlineFallback);
  const booking = detailQuery.data ?? (showingOffline ? offlineFallback?.booking : undefined);
  const canModify =
    booking &&
    !showingOffline &&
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
      ) : detailQuery.isError && !showingOffline ? (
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
          {showingOffline ? (
            <View style={styles.offlineBanner}>
              <WifiSquare size={16} color={colors.warning} variant="Bold" />
              <Text style={styles.offlineBannerText}>
                Đang xem vé lưu ngoại tuyến · Mã QR bên dưới vẫn check-in bình
                thường tại cửa hàng.
              </Text>
            </View>
          ) : null}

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
              <View style={styles.quickActionRow}>
                <AnimatedPressable
                  style={[styles.mapQuickBtn, styles.flexBtn]}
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
                  <Text style={styles.mapQuickText}>Chỉ đường</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  style={[styles.chatQuickBtn, styles.flexBtn]}
                  onPress={() => {
                    void handleOpenChat();
                  }}
                  disabled={openingChat}
                  accessibilityRole="button"
                  accessibilityLabel="Nhắn tin cho tiệm"
                >
                  {openingChat ? (
                    <ActivityIndicator size="small" color={colors.textPrimary} />
                  ) : (
                    <>
                      <MessageText
                        size={15}
                        color={colors.textPrimary}
                        variant="Bold"
                      />
                      <Text style={styles.chatQuickText}>Nhắn cho tiệm</Text>
                    </>
                  )}
                </AnimatedPressable>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Chuyên viên</Text>
                <Text style={styles.value}>{booking.staff.displayName}</Text>
              </View>
              {booking.bookedForName ? (
                <View style={styles.row}>
                  <Text style={styles.label}>Đặt hộ cho</Text>
                  <Text style={styles.value}>
                    {booking.bookedForName}
                    {booking.bookedForPhone ? ` · ${booking.bookedForPhone}` : ''}
                  </Text>
                </View>
              ) : null}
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
                    {booking.packageNameSnapshot
                      ? `Gói liệu trình (${booking.packageNameSnapshot})`
                      : `Mã ưu đãi (${booking.voucherCodeSnapshot ?? 'Voucher'})`}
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
                    {booking.review.photoUrls &&
                    booking.review.photoUrls.length > 0 ? (
                      <View style={styles.reviewPhotosRow}>
                        {booking.review.photoUrls.map((rawUrl, idx) => {
                          const resolved = resolveMediaUrl(rawUrl);
                          if (!resolved) return null;
                          return (
                            <AnimatedPressable
                              key={`${rawUrl}-${idx}`}
                              onPress={() => {
                                const photos = (booking.review?.photoUrls ?? [])
                                  .map((u) => resolveMediaUrl(u))
                                  .filter((u): u is string => Boolean(u))
                                  .map((u, i) => ({
                                    id: `rev-${i}`,
                                    url: u,
                                    caption: booking.review?.comment ?? undefined,
                                  }));
                                setLightboxPhotos(photos);
                                setLightboxIndex(idx);
                                setShowLightbox(true);
                              }}
                            >
                              <Image
                                source={{ uri: resolved }}
                                style={styles.reviewPhotoThumb}
                              />
                            </AnimatedPressable>
                          );
                        })}
                      </View>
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

        <View style={styles.starPickerGroup}>
          <Text style={styles.starPickerLabel}>
            Ảnh thực tế ({reviewPhotoUrls.length}/3)
          </Text>
          <View style={styles.reviewPhotosRow}>
            {reviewPhotoUrls.map((url, idx) => {
              const resolved = resolveMediaUrl(url);
              return (
                <View key={`${url}-${idx}`} style={styles.uploadThumbWrap}>
                  {resolved ? (
                    <Image
                      source={{ uri: resolved }}
                      style={styles.reviewPhotoThumb}
                    />
                  ) : null}
                  <AnimatedPressable
                    style={styles.removeThumbBtn}
                    onPress={() =>
                      setReviewPhotoUrls((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Xóa ảnh"
                  >
                    <CloseCircle size={18} color={colors.white} variant="Bold" />
                  </AnimatedPressable>
                </View>
              );
            })}
            {reviewPhotoUrls.length < 3 ? (
              <AnimatedPressable
                style={styles.addPhotoBox}
                onPress={handleAddReviewPhoto}
                disabled={uploadingPhoto}
                accessibilityRole="button"
                accessibilityLabel="Thêm ảnh đánh giá"
              >
                {uploadingPhoto ? (
                  <ActivityIndicator size="small" color={colors.brand} />
                ) : (
                  <>
                    <Camera size={20} color={colors.brand} variant="Bold" />
                    <Text style={styles.addPhotoText}>Thêm ảnh</Text>
                  </>
                )}
              </AnimatedPressable>
            ) : null}
          </View>
        </View>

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

      <PhotoLightboxModal
        visible={showLightbox}
        photos={lightboxPhotos}
        initialIndex={lightboxIndex}
        onClose={() => setShowLightbox(false)}
      />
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
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: HAIRLINE,
    borderColor: `${colors.warning}44`,
    backgroundColor: colors.warningSurface,
  },
  offlineBannerText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  flexBtn: { flex: 1 },
  chatQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    marginTop: 2,
  },
  chatQuickText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  reviewPhotosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  reviewPhotoThumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
  },
  uploadThumbWrap: {
    position: 'relative',
  },
  removeThumbBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: 'rgba(22, 21, 20, 0.72)',
    borderRadius: 12,
  },
  addPhotoBox: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.brand,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brand,
  },
});
