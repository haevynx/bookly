import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft2,
  ArrowRight,
  Card as CardIcon,
  Clock,
  Flash,
  Location,
  ShieldTick,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { CoverImage } from '../../shared/components/CoverImage';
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
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import {
  colors,
  HAIRLINE,
  radii,
  shadows,
  spacing,
} from '../../shared/theme/tokens';
import {
  formatDuration,
  formatVnd,
  formatWeekdayName,
  minutesToHHMM,
} from '../../shared/utils/format';
import { resolveEditorialCover } from '../../shared/utils/media';

type Props = NativeStackScreenProps<RootStackParamList, 'BranchDetail'>;

export function BranchDetailScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { branchId, branchName } = route.params;
  const startBookingForBranch = useBookingDraftStore(
    (s) => s.startBookingForBranch,
  );

  const query = useQuery({
    queryKey: ['branch', branchId],
    queryFn: () => businessesApi.getBranchDetail(branchId),
  });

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
    <View style={styles.safeArea}>
      {query.isLoading ? (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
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
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <EmptyState title="Không tìm thấy chi nhánh" />
        </SafeAreaView>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Full-Bleed Branch Cover with Dark-Tinted Liquid Glass Back */}
            <CoverImage uri={coverUri} height={264} scrimOpacity={0.86}>
              <SafeAreaView edges={['top']} style={styles.heroOverlay}>
                <IconButton
                  useGlass
                  tone="dark"
                  onPress={() => navigation.goBack()}
                  accessibilityLabel="Quay lại"
                  style={styles.floatingBack}
                >
                  <ArrowLeft2 size={20} color={colors.white} variant="Linear" />
                </IconButton>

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
                </View>
              </SafeAreaView>
            </CoverImage>

            {/* Smooth Rounded Sheet Overlap */}
            <View style={styles.sheetBody}>
              {/* Booking Policy Summary */}
              <SectionLabel title="Chính sách đặt lịch" />
              <FadeInView delay={0}>
                <Card style={styles.policyCard}>
                  <View style={styles.policyRow}>
                    <CardIcon
                      size={16}
                      color={colors.textSecondary}
                      variant="Linear"
                    />
                    <Text style={styles.policyLine}>
                      Thanh toán trực tiếp tại cửa hàng (không cần cọc)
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
                      Miễn phí hủy/đổi lịch trước ít nhất{' '}
                      {query.data.cancellationDeadlineMinutes} phút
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
                          Xác nhận tự động ngay khi giữ chỗ thành công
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
                          Cửa hàng xác nhận lịch hẹn trực tiếp qua thông báo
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
                      title="Đội ngũ chuyên viên"
                      trailing={`${query.data.staff.length} chuyên viên`}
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
                        </View>
                      ))}
                    </ScrollView>
                  </View>
                </FadeInView>
              ) : null}

              {/* Branch Services Menu */}
              <SectionLabel
                title="Bảng giá dịch vụ"
                trailing={`${query.data.services.length} dịch vụ`}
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

              {/* Operating Hours */}
              {query.data.operatingHours.length > 0 ? (
                <>
                  <SectionLabel title="Giờ mở cửa" />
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
                              ? 'Đóng cửa'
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
                <Text style={styles.footerHint}>Giá chỉ từ</Text>
                <Text style={styles.footerPrice}>
                  {minPrice !== null ? formatVnd(minPrice) : '—'}
                </Text>
              </View>
              <Button
                variant="brand"
                style={styles.footerCta}
                label="Đặt lịch ngay"
                rightIcon={
                  <ArrowRight size={18} color={colors.white} variant="Linear" />
                }
                onPress={handleStartBooking}
                disabled={query.data.services.length === 0}
              />
            </View>
          </StickyFooterBar>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  padded: { flex: 1, padding: spacing.md },
  scrollContent: { paddingBottom: spacing.xl },
  heroOverlay: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingBottom: 38,
    justifyContent: 'space-between',
  },
  floatingBack: {
    marginTop: 6,
    alignSelf: 'flex-start',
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
