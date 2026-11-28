import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft2,
  ArrowRight,
  Call,
  Clock,
  Location,
  Shop,
  TickCircle,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { CoverImage } from '../../shared/components/CoverImage';
import { GlassSurface } from '../../shared/components/GlassSurface';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  IconButton,
  SectionLabel,
  StatusBadge,
} from '../../shared/components/ui';
import { colors, HAIRLINE, radii, spacing } from '../../shared/theme/tokens';
import { formatCategoryLabel } from '../../shared/utils/format';
import { resolveEditorialCover } from '../../shared/utils/media';

type Props = NativeStackScreenProps<RootStackParamList, 'BusinessDetail'>;

export function BusinessDetailScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { businessIdOrSlug, businessName } = route.params;

  const query = useQuery({
    queryKey: ['business', businessIdOrSlug],
    queryFn: () => businessesApi.getBusinessDetail(businessIdOrSlug),
  });

  const coverUri = resolveEditorialCover({
    id: query.data?.id ?? businessIdOrSlug,
    category: query.data?.category,
    coverImageUrl: query.data?.coverUrl,
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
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
          <EmptyState
            icon={<Shop size={26} color={colors.brand} variant="Bulk" />}
            title="Không tìm thấy cửa hàng"
          />
        </SafeAreaView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Full-Bleed Editorial Hero Cover with Liquid Glass Controls */}
          <CoverImage uri={coverUri} height={284} scrimOpacity={0.84}>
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
                <View style={styles.heroPills}>
                  <GlassSurface
                    effect="regular"
                    fallbackTone="dark"
                    tintColor="rgba(22, 21, 20, 0.36)"
                    style={styles.glassPill}
                  >
                    <Text style={styles.glassPillText}>
                      {formatCategoryLabel(query.data.category)}
                    </Text>
                  </GlassSurface>
                  <GlassSurface
                    effect="regular"
                    fallbackTone="dark"
                    tintColor="rgba(22, 21, 20, 0.36)"
                    style={styles.glassPill}
                  >
                    <Text style={styles.glassPillText}>
                      {query.data.branches.length} cơ sở hoạt động
                    </Text>
                  </GlassSurface>
                </View>
                <Text style={styles.heroTitle}>
                  {query.data.name ?? businessName}
                </Text>
              </View>
            </SafeAreaView>
          </CoverImage>

          {/* Apple Maps / SwiftUI Rounded Sheet Transition */}
          <View style={styles.sheetBody}>
            {query.data.description || query.data.phone ? (
              <FadeInView delay={0}>
                <Card style={styles.infoCard}>
                  {query.data.description ? (
                    <Text style={styles.description}>
                      {query.data.description}
                    </Text>
                  ) : null}
                  {query.data.phone ? (
                    <View style={styles.contactRow}>
                      <View style={styles.contactIconWrap}>
                        <Call size={15} color={colors.brand} variant="Bulk" />
                      </View>
                      <Text style={styles.contact}>
                        Hotline: {query.data.phone}
                      </Text>
                    </View>
                  ) : null}
                </Card>
              </FadeInView>
            ) : null}

            <SectionLabel
              title="Chọn chi nhánh"
              trailing={`${query.data.branches.length} địa điểm`}
            />

            {query.data.branches.map((branch, idx) => (
              <FadeInView
                key={branch.id}
                delay={Math.min((idx + 1) * 40, 160)}
              >
                <AnimatedPressable
                  onPress={() =>
                    navigation.navigate('BranchDetail', {
                      branchId: branch.id,
                      branchName: branch.name,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Xem chi nhánh ${branch.name}`}
                >
                  <Card style={styles.branchCard}>
                    <View style={styles.branchTop}>
                      <Text style={styles.branchName}>{branch.name}</Text>
                      <StatusBadge
                        icon={
                          branch.autoConfirmBookings ? (
                            <TickCircle
                              size={12}
                              color={colors.success}
                              variant="Bold"
                            />
                          ) : (
                            <Clock
                              size={12}
                              color={colors.warning}
                              variant="Bold"
                            />
                          )
                        }
                        label={
                          branch.autoConfirmBookings
                            ? 'Xác nhận ngay'
                            : 'Chờ duyệt'
                        }
                        color={
                          branch.autoConfirmBookings
                            ? colors.success
                            : colors.warning
                        }
                        backgroundColor={
                          branch.autoConfirmBookings
                            ? colors.successSurface
                            : colors.warningSurface
                        }
                      />
                    </View>

                    <View style={styles.addrRow}>
                      <Location
                        size={15}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                      <Text style={styles.branchAddress}>
                        {branch.addressLine}
                        {branch.ward ? `, ${branch.ward}` : ''},{' '}
                        {branch.district}, {branch.city}
                      </Text>
                    </View>

                    <View style={styles.ctaRow}>
                      <Text style={styles.ctaHint}>
                        Xem bảng giá, chuyên viên &amp; đặt lịch
                      </Text>
                      <ArrowRight
                        size={16}
                        color={colors.brand}
                        variant="Linear"
                      />
                    </View>
                  </Card>
                </AnimatedPressable>
              </FadeInView>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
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
  heroBottom: { gap: 8 },
  heroPills: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  glassPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  glassPillText: {
    color: colors.white,
    fontSize: 11.5,
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.5,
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
  infoCard: { gap: 12 },
  description: {
    fontSize: 14.5,
    color: colors.textSecondary,
    lineHeight: 21,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
    borderTopColor: colors.separator,
  },
  contactIconWrap: {
    width: 30,
    height: 30,
    borderRadius: radii.full,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contact: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  branchCard: { gap: 10 },
  branchTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  branchName: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  branchAddress: {
    flex: 1,
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: HAIRLINE,
    borderTopColor: colors.separator,
  },
  ctaHint: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.brand,
  },
});
