import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft2,
  ArrowRight,
  Call,
  Card as CardIcon,
  Clock,
  Flash,
  Location,
  MessageText,
  Routing2,
  Send2,
  ShieldTick,
  Star1,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import { reviewsApi } from '../../shared/api/reviewsApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { CoverImage } from '../../shared/components/CoverImage';
import { FavoriteHeartButton } from '../../shared/components/FavoriteHeartButton';
import {
  type LightboxPhoto,
  PhotoLightboxModal,
} from '../../shared/components/PhotoLightboxModal';
import {
  Avatar,
  Button,
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  IconButton,
  PriceDisplay,
  SectionLabel,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useFavorites } from '../../shared/hooks/useFavorites';
import { useI18n } from '../../shared/i18n';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, shadows, spacing } from '../../shared/theme/tokens';
import {
  formatDuration,
  formatVnd,
  formatWeekdayName,
  minutesToHHMM,
} from '../../shared/utils/format';
import { promptOpenMaps } from '../../shared/utils/maps';
import { resolveEditorialCover } from '../../shared/utils/media';

type Props = NativeStackScreenProps<RootStackParamList, 'BranchDetail'>;

export function BranchDetailScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { branchId, branchName } = route.params;
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [reviewStaffId, setReviewStaffId] = useState<string | undefined>(
    undefined,
  );
  const [showGallery, setShowGallery] = useState(false);
  const startBookingForBranch = useBookingDraftStore(
    (s) => s.startBookingForBranch,
  );

  const query = useQuery({
    queryKey: ['branch', branchId],
    queryFn: () => businessesApi.getBranchDetail(branchId),
  });

  const reviewsQuery = useQuery({
    queryKey: ['branchReviews', branchId, reviewStaffId ?? 'ALL'],
    queryFn: () =>
      reviewsApi.listBranchReviews(branchId, {
        page: 1,
        limit: 8,
        staffId: reviewStaffId,
      }),
  });

  const { isFavorite, toggleFavorite } = useFavorites();

  const handleStartBooking = () => {
    if (!query.data) return;
    startBookingForBranch({
      id: query.data.id,
      businessName: query.data.business.name,
      name: query.data.name,
      addressLine: query.data.addressLine,
      district: query.data.district,
      city: query.data.city,
      timezone: query.data.timezone,
      autoConfirmBookings: query.data.autoConfirmBookings,
    });
    navigation.navigate('ServiceSelection', { branchId: query.data.id });
  };

  const coverUri = resolveEditorialCover({
    id: query.data?.id ?? branchId,
    category: query.data?.business.category,
  });

  const minPrice = query.data?.services.length
    ? Math.min(...query.data.services.map((s) => s.effectivePriceAmount))
    : null;

  return (
    <View style={[styles.safeArea, { backgroundColor: colors.background }]}>
      {query.isLoading ? (
        <SafeAreaView
          style={[styles.safeArea, { backgroundColor: colors.background }]}
          edges={['top']}
        >
          <CardSkeletonList count={3} />
        </SafeAreaView>
      ) : query.isError ? (
        <SafeAreaView style={styles.padded} edges={['top']}>
          <ErrorBanner
            message={query.error.message}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </SafeAreaView>
      ) : !query.data ? (
        <SafeAreaView
          style={[styles.safeArea, { backgroundColor: colors.background }]}
          edges={['top']}
        >
          <EmptyState title="Không tìm thấy chi nhánh" />
        </SafeAreaView>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                tintColor={colors.brand}
                colors={[colors.brand]}
                progressBackgroundColor={colors.surface}
                refreshing={query.isRefetching}
                onRefresh={() => {
                  void query.refetch();
                }}
              />
            }
          >
            {/* Full-Bleed Branch Cover with Dark-Tinted Liquid Glass Controls */}
            <Pressable onPress={() => setShowGallery(true)}>
              <CoverImage uri={coverUri} height={264} scrimOpacity={0.86}>
              <SafeAreaView edges={['top']} style={styles.heroOverlay}>
                <View style={styles.heroTopRow}>
                  <IconButton
                    useGlass
                    tone="dark"
                    onPress={() => navigation.goBack()}
                    accessibilityLabel="Quay lại"
                    style={styles.floatingBack}
                  >
                    <ArrowLeft2
                      size={20}
                      color={colors.white}
                      variant="Linear"
                    />
                  </IconButton>

                  <View style={styles.heroTopActions}>
                    <IconButton
                      useGlass
                      tone="dark"
                      onPress={() => {
                        void Share.share({
                          title: query.data.business.name,
                          message: `${query.data.business.name} — ${query.data.name}\n${query.data.addressLine}, ${query.data.district}, ${query.data.city}\nMở trực tiếp trên Bookly: bookly://branch/${query.data.id}`,
                        });
                      }}
                      accessibilityLabel="Chia sẻ cửa hàng"
                      style={styles.floatingBack}
                    >
                      <Send2 size={18} color={colors.white} variant="Linear" />
                    </IconButton>

                    <FavoriteHeartButton
                      favorited={isFavorite(query.data.id)}
                      onPress={() =>
                        toggleFavorite(query.data.id, () =>
                          navigation.navigate('Login'),
                        )
                      }
                      size={40}
                      style={styles.floatingBack}
                    />
                  </View>
                </View>

                <View style={styles.heroBottom}>
                  <Text style={styles.heroEyebrow}>
                    {query.data.business.name.toUpperCase()}
                  </Text>
                  <Text style={styles.heroTitle}>
                    {query.data.name ?? branchName}
                  </Text>
                  <View style={styles.heroAddrRow}>
                    <Location
                      size={14}
                      color={colors.brandLight}
                      variant="Bold"
                    />
                    <Text style={styles.heroAddr} numberOfLines={1}>
                      {query.data.addressLine}, {query.data.district},{' '}
                      {query.data.city}
                    </Text>
                  </View>
                  {(query.data.reviewCount ?? 0) > 0 ? (
                    <View style={styles.heroRatingPill}>
                      <Star1 size={13} color="#F59E0B" variant="Bold" />
                      <Text style={styles.heroRatingText}>
                        {(query.data.ratingAvg ?? 0).toFixed(1)} ·{' '}
                        {query.data.reviewCount} đánh giá
                      </Text>
                    </View>
                  ) : null}
                </View>
              </SafeAreaView>
              </CoverImage>
            </Pressable>

            {/* Smooth Rounded Sheet Overlap */}
            <View
              style={[
                styles.sheetBody,
                { backgroundColor: colors.background },
              ]}
            >
              {/* Location & Direct Apple/Google Maps Bar */}
              <FadeInView delay={0}>
                <Card style={styles.locationCard}>
                  <View style={styles.locationHeader}>
                    <View style={styles.locationIconBox}>
                      <Location size={18} color={colors.brand} variant="Bold" />
                    </View>
                    <View style={styles.locationInfo}>
                      <Text style={styles.locationTitle}>
                        {t.bookingFlow.branchAddress}
                      </Text>
                      <Text style={styles.locationAddress}>
                        {query.data.addressLine}, {query.data.district},{' '}
                        {query.data.city}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.locationActions}>
                    <AnimatedPressable
                      style={styles.mapActionBtn}
                      onPress={() =>
                        promptOpenMaps({
                          label: `${query.data.business.name} — ${query.data.name}`,
                          addressLine: query.data.addressLine,
                          district: query.data.district,
                          city: query.data.city,
                          latitude: query.data.latitude,
                          longitude: query.data.longitude,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Mở chỉ đường trên Apple Maps hoặc Google Maps"
                    >
                      <Routing2 size={16} color={colors.brand} variant="Bold" />
                      <Text style={styles.mapActionText}>
                        {t.bookingFlow.directions}
                      </Text>
                    </AnimatedPressable>

                    {query.data.phone ? (
                      <AnimatedPressable
                        style={styles.callActionBtn}
                        onPress={() => {
                          void Linking.openURL(`tel:${query.data.phone}`);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Gọi điện thoại chi nhánh"
                      >
                        <Call
                          size={15}
                          color={colors.textPrimary}
                          variant="Linear"
                        />
                        <Text style={styles.callActionText}>
                          {t.bookingFlow.callBranch}
                        </Text>
                      </AnimatedPressable>
                    ) : null}
                  </View>
                </Card>
              </FadeInView>

              {/* Booking Policy Summary */}
              <SectionLabel title={t.bookingFlow.bookingPolicy} />
              <FadeInView delay={0}>
                <Card style={styles.policyCard}>
                  <View style={styles.policyRow}>
                    <CardIcon
                      size={16}
                      color={colors.textSecondary}
                      variant="Linear"
                    />
                    <Text style={styles.policyLine}>
                      {t.bookingFlow.payAtStoreLine}
                    </Text>
                  </View>
                  <View style={styles.policyDivider} />
                  <View style={styles.policyRow}>
                    <Clock
                      size={16}
                      color={colors.textSecondary}
                      variant="Linear"
                    />
                    <Text style={styles.policyLine}>
                      {t.bookingFlow.cancelDeadlineLine(
                        query.data.cancellationDeadlineMinutes,
                      )}
                    </Text>
                  </View>
                  {query.data.autoConfirmBookings ? (
                    <>
                      <View style={styles.policyDivider} />
                      <View style={styles.policyRow}>
                        <Flash
                          size={16}
                          color={colors.success}
                          variant="Bold"
                        />
                        <Text style={styles.policyLine}>
                          {t.bookingFlow.autoConfirmLine}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={styles.policyDivider} />
                      <View style={styles.policyRow}>
                        <ShieldTick
                          size={16}
                          color={colors.secondary}
                          variant="Bulk"
                        />
                        <Text style={styles.policyLine}>
                          {t.bookingFlow.manualConfirmLine}
                        </Text>
                      </View>
                    </>
                  )}
                </Card>
              </FadeInView>

              {/* Horizontal Staff Showcase */}
              {query.data.staff.length > 0 ? (
                <FadeInView delay={40}>
                  <View style={styles.staffSection}>
                    <SectionLabel
                      title={t.bookingFlow.teamSection}
                      trailing={t.bookingFlow.staffCount(query.data.staff.length)}
                    />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.staffStrip}
                      style={styles.bleedScroll}
                    >
                      {query.data.staff.map((stf) => (
                        <View key={stf.id} style={styles.staffChipCard}>
                          <Avatar name={stf.displayName} size={50} />
                          <Text style={styles.staffName} numberOfLines={1}>
                            {stf.displayName}
                          </Text>
                          {stf.title ? (
                            <Text style={styles.staffTitle} numberOfLines={1}>
                              {stf.title}
                            </Text>
                          ) : null}
                          {(stf.reviewCount ?? 0) > 0 ? (
                            <View style={styles.staffRatingPill}>
                              <Star1 size={11} color="#F59E0B" variant="Bold" />
                              <Text style={styles.staffRatingText}>
                                {(stf.ratingAvg ?? 0).toFixed(1)}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ))}
                    </ScrollView>
                  </View>
                </FadeInView>
              ) : null}

              {/* Branch Services Menu */}
              <SectionLabel
                title={t.bookingFlow.servicesSection}
                trailing={t.bookingFlow.servicesCount(query.data.services.length)}
              />
              <FadeInView delay={80}>
                <Card style={styles.groupedCard}>
                  {query.data.services.map((svc, idx) => (
                    <View
                      key={svc.id}
                      style={[
                        styles.serviceRow,
                        idx === query.data.services.length - 1 &&
                          styles.lastRow,
                      ]}
                    >
                      <View style={styles.serviceInfo}>
                        <Text style={styles.serviceName}>{svc.name}</Text>
                        <Text style={styles.serviceMeta}>
                          {formatDuration(svc.effectiveDurationMinutes)}
                        </Text>
                      </View>
                      <PriceDisplay amount={svc.effectivePriceAmount} accent />
                    </View>
                  ))}
                </Card>
              </FadeInView>

              {/* Verified Customer Reviews */}
              <SectionLabel
                title={t.bookingFlow.reviewsSection}
                trailing={
                  (reviewsQuery.data?.summary?.reviewCount ?? 0) > 0
                    ? `${(reviewsQuery.data?.summary?.ratingAvg ?? 0).toFixed(1)} ★ (${reviewsQuery.data?.summary?.reviewCount ?? 0})`
                    : undefined
                }
              />
              {query.data.staff.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.reviewFilterRow}
                  style={styles.bleedScroll}
                >
                  <AnimatedPressable
                    style={[
                      styles.reviewFilterPill,
                      !reviewStaffId && styles.reviewFilterPillActive,
                    ]}
                    onPress={() => setReviewStaffId(undefined)}
                  >
                    <Text
                      style={[
                        styles.reviewFilterText,
                        !reviewStaffId && styles.reviewFilterTextActive,
                      ]}
                    >
                      {t.common.all}
                    </Text>
                  </AnimatedPressable>
                  {query.data.staff.map((stf) => {
                    const active = reviewStaffId === stf.id;
                    return (
                      <AnimatedPressable
                        key={`rev-filter-${stf.id}`}
                        style={[
                          styles.reviewFilterPill,
                          active && styles.reviewFilterPillActive,
                        ]}
                        onPress={() => setReviewStaffId(stf.id)}
                      >
                        <Text
                          style={[
                            styles.reviewFilterText,
                            active && styles.reviewFilterTextActive,
                          ]}
                        >
                          {stf.displayName}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </ScrollView>
              ) : null}
              <FadeInView delay={120}>
                {reviewsQuery.data?.summary &&
                (reviewsQuery.data.reviews?.length ?? 0) > 0 ? (
                  <Card style={styles.reviewsCard}>
                    <View style={styles.reviewSummaryRow}>
                      <View style={styles.reviewScoreCol}>
                        <Text style={styles.reviewBigScore}>
                          {reviewsQuery.data.summary.ratingAvg.toFixed(1)}
                        </Text>
                        <Text style={styles.reviewCountSub}>
                          {reviewsQuery.data.summary.reviewCount} đánh giá xác
                          thực
                        </Text>
                      </View>
                      <View style={styles.breakdownCol}>
                        {([5, 4, 3, 2, 1] as const).map((star) => {
                          const count =
                            reviewsQuery.data.summary.breakdown?.[star] ?? 0;
                          const total = Math.max(
                            1,
                            reviewsQuery.data.summary.reviewCount,
                          );
                          const pct = Math.round((count / total) * 100);
                          return (
                            <View key={star} style={styles.breakdownRow}>
                              <Text style={styles.breakdownStar}>{star}★</Text>
                              <View style={styles.breakdownTrack}>
                                <View
                                  style={[
                                    styles.breakdownFill,
                                    { width: `${pct}%` },
                                  ]}
                                />
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>

                    {reviewsQuery.data.reviews.map((rev, idx) => (
                      <View
                        key={rev.id}
                        style={[
                          styles.reviewItem,
                          idx === reviewsQuery.data.reviews.length - 1 &&
                            styles.lastRow,
                        ]}
                      >
                        <View style={styles.reviewItemHead}>
                          <View style={styles.reviewAuthorCol}>
                            <Text style={styles.reviewAuthor}>
                              {rev.customerName}
                            </Text>
                            <Text style={styles.reviewMeta}>
                              Thợ: {rev.staffName} ·{' '}
                              {new Date(rev.createdAt).toLocaleDateString(
                                'vi-VN',
                              )}
                            </Text>
                          </View>
                          <View style={styles.reviewStarChip}>
                            <Star1 size={12} color="#F59E0B" variant="Bold" />
                            <Text style={styles.reviewStarText}>
                              {rev.branchRating}.0
                            </Text>
                          </View>
                        </View>
                        {rev.comment ? (
                          <Text style={styles.reviewComment}>
                            {rev.comment}
                          </Text>
                        ) : null}
                        {rev.ownerReply ? (
                          <View style={styles.replyBox}>
                            <View style={styles.replyHeader}>
                              <MessageText
                                size={13}
                                color={colors.brand}
                                variant="Bulk"
                              />
                              <Text style={styles.replyLabel}>
                                Phản hồi từ cửa hàng
                              </Text>
                            </View>
                            <Text style={styles.replyBody}>
                              {rev.ownerReply}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ))}
                  </Card>
                ) : (
                  <Card style={styles.reviewsCard}>
                    <Text style={styles.emptyReviewText}>
                      {t.bookingFlow.noReviewsYet}
                    </Text>
                  </Card>
                )}
              </FadeInView>

              {/* Operating Hours */}
              {query.data.operatingHours.length > 0 ? (
                <>
                  <SectionLabel title={t.bookingFlow.hoursSection} />
                  <FadeInView delay={110}>
                    <Card style={styles.groupedCard}>
                      {query.data.operatingHours.map((oh, idx) => (
                        <View
                          key={oh.dayOfWeek}
                          style={[
                            styles.hourRow,
                            idx === query.data.operatingHours.length - 1 &&
                              styles.lastRow,
                          ]}
                        >
                          <Text style={styles.hourDay}>
                            {formatWeekdayName(oh.dayOfWeek)}
                          </Text>
                          <Text
                            style={[
                              styles.hourTime,
                              oh.isClosed && styles.hourClosed,
                            ]}
                          >
                            {oh.isClosed
                              ? t.bookingFlow.closed
                              : `${minutesToHHMM(oh.openMinute)} – ${minutesToHHMM(oh.closeMinute)}`}
                          </Text>
                        </View>
                      ))}
                    </Card>
                  </FadeInView>
                </>
              ) : null}
            </View>
          </ScrollView>

          {/* Unified Apple Sticky Footer Bar */}
          <StickyFooterBar>
            <View style={styles.footerRow}>
              <View style={styles.footerPriceCol}>
                <Text style={styles.footerHint}>{t.bookingFlow.priceFrom}</Text>
                <Text style={styles.footerPrice}>
                  {minPrice !== null ? formatVnd(minPrice) : '—'}
                </Text>
              </View>
              <Button
                variant="brand"
                style={styles.footerCta}
                label={t.bookingFlow.bookNow}
                rightIcon={
                  <ArrowRight size={18} color={colors.white} variant="Linear" />
                }
                onPress={handleStartBooking}
                disabled={query.data.services.length === 0}
              />
            </View>
          </StickyFooterBar>

          <PhotoLightboxModal
            visible={showGallery}
            title={query.data.name}
            photos={
              (query.data.images && query.data.images.length > 0
                ? query.data.images.map(
                    (img): LightboxPhoto => ({
                      id: img.id,
                      url: img.url,
                      caption: img.altText,
                    }),
                  )
                : [
                    {
                      id: 'cover',
                      url: coverUri,
                      caption: `${query.data.business.name} — ${query.data.addressLine}`,
                    },
                  ])
            }
            onClose={() => setShowGallery(false)}
          />
        </>
      )}
    </View>
  );
}

const createStyles = (colors: AppColorPalette) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: spacing.md },
  scrollContent: { paddingBottom: spacing.xl },
  heroOverlay: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingBottom: 38,
    justifyContent: 'space-between',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  floatingBack: {
    marginTop: 6,
  },
  heroRatingPill: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(20, 19, 18, 0.52)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  heroRatingText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  heroBottom: { gap: 4 },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.brandLight,
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.4,
  },
  heroAddrRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroAddr: {
    flex: 1,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '500',
  },
  sheetBody: {
    marginTop: -24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: colors.background,
    padding: spacing.md,
    paddingTop: 18,
    gap: 14,
  },
  locationCard: {
    gap: 12,
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  locationIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationInfo: {
    flex: 1,
    gap: 2,
  },
  locationTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textMuted,
  },
  locationAddress: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  locationActions: {
    flexDirection: 'row',
    gap: 10,
  },
  mapActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: colors.brandSurface,
  },
  mapActionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.brand,
  },
  callActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  callActionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  policyCard: {
    paddingVertical: 12,
    gap: 10,
  },
  policyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  policyDivider: {
    height: HAIRLINE,
    backgroundColor: colors.separator,
    marginLeft: 26,
  },
  policyLine: {
    flex: 1,
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  staffSection: { gap: 14 },
  bleedScroll: { marginHorizontal: -spacing.md },
  staffStrip: {
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
  },
  staffChipCard: {
    minWidth: 138,
    maxWidth: 164,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingVertical: 14,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 6,
    ...shadows.card,
  },
  staffName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  staffTitle: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  staffRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  staffRatingText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  reviewsCard: {
    gap: 12,
  },
  reviewSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingBottom: 12,
    borderBottomWidth: HAIRLINE,
    borderBottomColor: colors.separator,
  },
  reviewScoreCol: {
    alignItems: 'center',
    minWidth: 84,
    gap: 2,
  },
  reviewBigScore: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  reviewCountSub: {
    fontSize: 11.5,
    color: colors.textMuted,
    textAlign: 'center',
  },
  breakdownCol: {
    flex: 1,
    gap: 4,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  breakdownStar: {
    width: 24,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  breakdownTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  reviewItem: {
    gap: 8,
    paddingBottom: 12,
    borderBottomWidth: HAIRLINE,
    borderBottomColor: colors.separator,
  },
  reviewItemHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  reviewAuthorCol: { flex: 1, gap: 2 },
  reviewAuthor: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  reviewMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  reviewStarChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  reviewStarText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  reviewComment: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  replyBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: 10,
    gap: 4,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand,
  },
  replyBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  emptyReviewText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textMuted,
  },
  reviewFilterRow: {
    gap: 8,
    paddingHorizontal: spacing.md,
  },
  reviewFilterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  reviewFilterPillActive: {
    backgroundColor: colors.primary,
  },
  reviewFilterText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  reviewFilterTextActive: {
    color: colors.primaryForeground,
  },
  groupedCard: {
    paddingVertical: 6,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: HAIRLINE,
    borderBottomColor: colors.separator,
  },
  lastRow: { borderBottomWidth: 0 },
  serviceInfo: { flex: 1, paddingRight: spacing.sm },
  serviceName: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  serviceMeta: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  hourRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: HAIRLINE,
    borderBottomColor: colors.separator,
  },
  hourDay: { fontSize: 14, color: colors.textSecondary },
  hourTime: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  hourClosed: { color: colors.textMuted, fontWeight: '500' },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  footerPriceCol: { gap: 1 },
  footerHint: { fontSize: 12, color: colors.textMuted, fontWeight: '500' },
  footerPrice: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  footerCta: { flex: 1 },
});
