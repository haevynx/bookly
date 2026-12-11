import React, { useMemo, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowRight2,
  MagicStar,
  People,
  Star1,
} from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicStaffItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  BookingStepProgress,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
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
  PriceDisplay,
  ScreenHeader,
  StatusBadge,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { radii, spacing } from '../../shared/theme/tokens';
import { formatDuration } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'StaffSelection'>;

export function StaffSelectionScreen({ navigation }: Props): React.JSX.Element {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const branch = useBookingDraftStore((s) => s.branch);
  const selectedServices = useBookingDraftStore((s) => s.selectedServices);
  const selectedStaff = useBookingDraftStore((s) => s.selectedStaff);
  const setSelectedStaff = useBookingDraftStore((s) => s.setSelectedStaff);
  const [lightboxState, setLightboxState] = useState<{
    title: string;
    photos: LightboxPhoto[];
    index: number;
  } | null>(null);

  const serviceIds = selectedServices.map((s) => s.id);

  const staffQuery = useQuery({
    queryKey: ['branchStaff', branch?.id, serviceIds],
    queryFn: () => businessesApi.listBranchStaff(branch!.id, serviceIds),
    enabled: Boolean(branch?.id && serviceIds.length > 0),
  });

  const handleSelectAndContinue = (staff: PublicStaffItem | null) => {
    setSelectedStaff(staff);
    navigation.navigate('SlotSelection');
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={t.bookingFlow.selectStaffTitle}
        subtitle={t.bookingFlow.selectStaffSub}
        onBack={() => navigation.goBack()}
      />
      <BookingStepProgress currentStep={2} />

      <View style={styles.body}>
        {staffQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : staffQuery.isError ? (
          <View style={styles.padded}>
            <ErrorBanner
              message={staffQuery.error.message}
              onRetry={() => {
                void staffQuery.refetch();
              }}
            />
          </View>
        ) : (staffQuery.data ?? []).length === 0 ? (
          <View style={styles.centerFill}>
            <EmptyState
              icon={<People size={26} color={colors.brand} variant="Bulk" />}
              title="Chưa có chuyên viên phù hợp"
              description="Hiện chưa có nhân viên phụ trách đủ combo này. Hãy thử chọn ít dịch vụ hơn."
              actionLabel="Chọn lại dịch vụ"
              onAction={() => navigation.goBack()}
            />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.container}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                tintColor={colors.brand}
                colors={[colors.brand]}
                progressBackgroundColor={colors.surface}
                refreshing={staffQuery.isRefetching}
                onRefresh={() => {
                  void staffQuery.refetch();
                }}
              />
            }
          >
            <FadeInView delay={0}>
              <AnimatedPressable
                onPress={() => handleSelectAndContinue(null)}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedStaff === null }}
              >
                <Card selected={selectedStaff === null} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.anyAvatar}>
                      <MagicStar size={22} color={colors.brand} variant="Bulk" />
                    </View>
                    <View style={styles.flex}>
                      <View style={styles.titleBadgeRow}>
                        <Text style={styles.staffName}>
                          {t.bookingFlow.anyStaffTitle}
                        </Text>
                        <StatusBadge
                          label={t.bookingFlow.recommendedBadge}
                          color={colors.secondary}
                          backgroundColor={colors.secondarySurface}
                        />
                      </View>
                      <Text style={styles.staffDesc}>
                        {t.bookingFlow.anyStaffDesc}
                      </Text>
                    </View>
                    <ArrowRight2
                      size={16}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                  </View>
                </Card>
              </AnimatedPressable>
            </FadeInView>

            {(staffQuery.data ?? []).map((staff, idx) => {
              const isSelected = selectedStaff?.id === staff.id;
              return (
                <FadeInView
                  key={staff.id}
                  delay={Math.min((idx + 1) * 40, 180)}
                >
                  <AnimatedPressable
                    onPress={() => handleSelectAndContinue(staff)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Card selected={isSelected} style={styles.card}>
                      <View style={styles.cardHeader}>
                        <Avatar name={staff.displayName} size={48} />
                        <View style={styles.flex}>
                          <Text style={styles.staffName}>
                            {staff.displayName}
                          </Text>
                          {staff.title ? (
                            <Text style={styles.staffTitle}>{staff.title}</Text>
                          ) : null}
                          {(staff.reviewCount ?? 0) > 0 ? (
                            <View style={styles.staffRatingRow}>
                              <Star1 size={12} color="#F59E0B" variant="Bold" />
                              <Text style={styles.staffRatingText}>
                                {(staff.ratingAvg ?? 0).toFixed(1)} (
                                {staff.reviewCount} đánh giá)
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {staff.estimatedTotalPriceAmount !== undefined ? (
                          <View style={styles.priceBox}>
                            <PriceDisplay
                              amount={staff.estimatedTotalPriceAmount}
                              accent
                            />
                            {staff.estimatedTotalDurationMinutes !==
                            undefined ? (
                              <Text style={styles.durationText}>
                                {formatDuration(
                                  staff.estimatedTotalDurationMinutes,
                                )}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                      {staff.bio ? (
                        <Text style={styles.staffDesc}>{staff.bio}</Text>
                      ) : null}
                      {staff.portfolioImages &&
                      staff.portfolioImages.length > 0 ? (
                        <View style={styles.portfolioWrap}>
                          <Text style={styles.portfolioLabel}>
                            {t.bookingFlow.recentPortfolio}
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.portfolioRow}
                          >
                            {staff.portfolioImages.map((img, photoIdx) => (
                              <AnimatedPressable
                                key={img.id}
                                style={styles.portfolioItem}
                                onPress={() =>
                                  setLightboxState({
                                    title: staff.displayName,
                                    photos: staff.portfolioImages ?? [],
                                    index: photoIdx,
                                  })
                                }
                                accessibilityRole="button"
                                accessibilityLabel={
                                  img.caption ??
                                  `Xem ảnh mẫu của ${staff.displayName}`
                                }
                              >
                                <Image
                                  source={{ uri: img.url }}
                                  style={styles.portfolioImg}
                                  resizeMode="cover"
                                />
                                {img.caption ? (
                                  <Text
                                    style={styles.portfolioCaption}
                                    numberOfLines={1}
                                  >
                                    {img.caption}
                                  </Text>
                                ) : null}
                              </AnimatedPressable>
                            ))}
                          </ScrollView>
                        </View>
                      ) : null}
                    </Card>
                  </AnimatedPressable>
                </FadeInView>
              );
            })}
          </ScrollView>
        )}
      </View>

      <StickyFooterBar>
        <Button
          variant="brand"
          label={t.bookingFlow.continueSlot}
          rightIcon={
            <ArrowRight
              size={17}
              color={
                (staffQuery.data ?? []).length === 0
                  ? colors.textMuted
                  : colors.white
              }
              variant="Linear"
            />
          }
          disabled={(staffQuery.data ?? []).length === 0}
          onPress={() => navigation.navigate('SlotSelection')}
        />
      </StickyFooterBar>

      <PhotoLightboxModal
        visible={Boolean(lightboxState)}
        title={lightboxState?.title}
        photos={lightboxState?.photos ?? []}
        initialIndex={lightboxState?.index ?? 0}
        onClose={() => setLightboxState(null)}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColorPalette) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  centerFill: { flex: 1, justifyContent: 'center' },
  flex: { flex: 1, gap: 3 },
  padded: { padding: spacing.md },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    gap: 12,
    paddingBottom: spacing.xl,
  },
  card: { gap: 8 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  anyAvatar: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  staffTitle: { fontSize: 13, color: colors.textSecondary },
  staffRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  staffRatingText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  staffDesc: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
  priceBox: { alignItems: 'flex-end', gap: 2 },
  durationText: { fontSize: 12, color: colors.textMuted },
  portfolioWrap: {
    gap: 6,
    marginTop: 4,
  },
  portfolioLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  portfolioRow: {
    gap: 8,
  },
  portfolioItem: {
    width: 96,
    gap: 4,
  },
  portfolioImg: {
    width: 96,
    height: 96,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  portfolioCaption: {
    fontSize: 11,
    color: colors.textSecondary,
  },
});
