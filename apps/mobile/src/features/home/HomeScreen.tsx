import React, { useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight2,
  Drop,
  Element3,
  Flash,
  Location,
  LoginCurve,
  Magicpen,
  MagicStar,
  Scissor,
  SearchNormal1,
  Shop,
} from 'iconsax-react-nativejs';
import { BusinessCategory } from '@bookly/shared-types';
import type {
  CustomerTabParamList,
  RootStackParamList,
} from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicBusinessItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { CoverImage } from '../../shared/components/CoverImage';
import { GlassSurface } from '../../shared/components/GlassSurface';
import {
  Avatar,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
} from '../../shared/components/ui';
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  colors,
  HAIRLINE,
  radii,
  shadows,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';
import { formatCategoryLabel } from '../../shared/utils/format';
import { resolveEditorialCover } from '../../shared/utils/media';

type HomeNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'HomeTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const CATEGORY_FILTERS: Array<{
  label: string;
  value: BusinessCategory | undefined;
  renderIcon: (active: boolean) => React.JSX.Element;
}> = [
  {
    label: 'Tất cả',
    value: undefined,
    renderIcon: (active) => (
      <Element3
        size={15}
        color={active ? colors.white : colors.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
  {
    label: 'Barber Shop',
    value: BusinessCategory.BARBER_SHOP,
    renderIcon: (active) => (
      <Scissor
        size={15}
        color={active ? colors.white : colors.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
  {
    label: 'Hair Salon',
    value: BusinessCategory.HAIR_SALON,
    renderIcon: (active) => (
      <MagicStar
        size={15}
        color={active ? colors.white : colors.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
];

const QUICK_STYLES = [
  {
    label: 'Skin Fade',
    renderIcon: () => <Scissor size={15} color={colors.brand} variant="Bulk" />,
  },
  {
    label: 'Cắt & Gội',
    renderIcon: () => <Drop size={15} color={colors.brand} variant="Bulk" />,
  },
  {
    label: 'Nhuộm / Uốn',
    renderIcon: () => (
      <Magicpen size={15} color={colors.brand} variant="Bulk" />
    ),
  },
  {
    label: 'Xác nhận ngay',
    renderIcon: () => <Flash size={15} color={colors.brand} variant="Bulk" />,
  },
] as const;

export function HomeScreen(): React.JSX.Element {
  const navigation = useNavigation<HomeNavProp>();
  const user = useAuthStore((s) => s.user);
  const [selectedCategory, setSelectedCategory] = useState<
    BusinessCategory | undefined
  >(undefined);

  const businessesQuery = useQuery({
    queryKey: ['businesses', { category: selectedCategory }],
    queryFn: () =>
      businessesApi.listBusinesses({
        category: selectedCategory,
        page: 1,
        limit: 20,
      }),
  });

  const businesses = businessesQuery.data?.data ?? [];

  const renderBusinessCard = ({
    item,
    index,
  }: {
    item: PublicBusinessItem;
    index: number;
  }) => {
    const coverUri = resolveEditorialCover({
      id: item.id,
      category: item.category,
      coverImageUrl: item.coverUrl,
    });
    const hasInstantConfirm = item.branches.some((b) => b.autoConfirmBookings);

    return (
      <FadeInView delay={Math.min(index * 45, 160)}>
        <AnimatedPressable
          style={styles.businessCard}
          onPress={() =>
            navigation.navigate('BusinessDetail', {
              businessIdOrSlug: item.id,
              businessName: item.name,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Xem cửa hàng ${item.name}`}
        >
          <CoverImage uri={coverUri} height={186} scrimOpacity={0.78}>
            <View style={styles.coverOverlayTop}>
              <GlassSurface
                effect="regular"
                fallbackTone="dark"
                tintColor="rgba(22, 21, 20, 0.36)"
                style={styles.glassPill}
              >
                <Text style={styles.glassPillText}>
                  {formatCategoryLabel(item.category)}
                </Text>
              </GlassSurface>
              {hasInstantConfirm ? (
                <View style={styles.instantBadge}>
                  <Flash size={11} color={colors.white} variant="Bold" />
                  <Text style={styles.instantText}>Xác nhận ngay</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.coverOverlayBottom}>
              <Text style={styles.coverShopName} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
          </CoverImage>

          <View style={styles.cardBody}>
            {item.description ? (
              <Text style={styles.businessDesc} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}

            {item.branches.length > 0 ? (
              <View style={styles.branchPreviewList}>
                {item.branches.slice(0, 2).map((branch) => (
                  <View key={branch.id} style={styles.branchRow}>
                    <Location
                      size={14}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                    <Text style={styles.branchLine} numberOfLines={1}>
                      {branch.name} · {branch.district}, {branch.city}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.cardFooter}>
              <View style={styles.branchCountRow}>
                <Shop size={14} color={colors.secondary} variant="Bulk" />
                <Text style={styles.branchCountText}>
                  {item.branches.length} cơ sở đang mở
                </Text>
              </View>
              <View style={styles.bookNowLink}>
                <Text style={styles.bookNowText}>Xem &amp; Đặt lịch</Text>
                <ArrowRight2 size={14} color={colors.brand} variant="Linear" />
              </View>
            </View>
          </View>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  const renderListHeader = () => (
    <View style={styles.listHeaderWrap}>
      {/* Floating Search Capsule */}
      <AnimatedPressable
        style={styles.searchPill}
        onPress={() => navigation.navigate('SearchTab')}
        accessibilityRole="button"
        accessibilityLabel="Tìm kiếm Barber Shop hoặc Hair Salon"
      >
        <SearchNormal1 size={18} color={colors.textMuted} variant="Linear" />
        <Text style={styles.searchPillText} numberOfLines={1}>
          Tìm Barber, Hair Salon, dịch vụ...
        </Text>
      </AnimatedPressable>

      {/* Soft Capsule Quick Discovery Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickStrip}
        style={styles.bleedScroll}
      >
        {QUICK_STYLES.map((item) => (
          <AnimatedPressable
            key={item.label}
            style={styles.quickPill}
            onPress={() => navigation.navigate('SearchTab')}
            accessibilityRole="button"
            accessibilityLabel={`Tìm dịch vụ ${item.label}`}
          >
            {item.renderIcon()}
            <Text style={styles.quickPillLabel}>{item.label}</Text>
          </AnimatedPressable>
        ))}
      </ScrollView>

      {/* Featured Horizontal Editorial Carousel */}
      {businesses.length > 0 ? (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionHeading}>Điểm đến nổi bật</Text>
            <Text style={styles.sectionSub}>Chọn lọc</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={280}
            decelerationRate="fast"
            contentContainerStyle={styles.carouselContent}
            style={styles.bleedScroll}
          >
            {businesses.slice(0, 5).map((shop) => {
              const coverUri = resolveEditorialCover({
                id: `${shop.id}-feat`,
                category: shop.category,
                coverImageUrl: shop.coverUrl,
              });
              return (
                <AnimatedPressable
                  key={`feat-${shop.id}`}
                  style={styles.featuredCard}
                  onPress={() =>
                    navigation.navigate('BusinessDetail', {
                      businessIdOrSlug: shop.id,
                      businessName: shop.name,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Xem cửa hàng nổi bật ${shop.name}`}
                >
                  <CoverImage
                    uri={coverUri}
                    height={158}
                    borderRadius={22}
                    scrimOpacity={0.82}
                  >
                    <View style={styles.featTop}>
                      <GlassSurface
                        effect="regular"
                        fallbackTone="dark"
                        tintColor="rgba(22, 21, 20, 0.38)"
                        style={styles.glassPill}
                      >
                        <Text style={styles.glassPillText}>
                          {formatCategoryLabel(shop.category)}
                        </Text>
                      </GlassSurface>
                    </View>
                    <View style={styles.featBottom}>
                      <Text style={styles.featTitle} numberOfLines={1}>
                        {shop.name}
                      </Text>
                      <Text style={styles.featSub} numberOfLines={1}>
                        {shop.branches[0]
                          ? `${shop.branches[0].district}, ${shop.branches[0].city}`
                          : `${shop.branches.length} cơ sở`}
                      </Text>
                    </View>
                  </CoverImage>
                </AnimatedPressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Section Heading + Smooth Capsule Category Filters */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Khám phá gần bạn</Text>
          <Text style={styles.sectionSub}>{businesses.length} cửa hàng</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.bleedScroll}
        >
          {CATEGORY_FILTERS.map((filter) => {
            const active = selectedCategory === filter.value;
            return (
              <AnimatedPressable
                key={filter.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategory(filter.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {filter.renderIcon(active)}
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {filter.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LargeTitleHeader
        eyebrow={
          <View style={styles.locationPill}>
            <Location size={13} color={colors.brand} variant="Bold" />
            <Text style={styles.locationText}>TP. Hồ Chí Minh</Text>
          </View>
        }
        title={user ? user.fullName : 'Khám phá'}
        rightSlot={
          !user ? (
            <AnimatedPressable
              style={styles.loginChip}
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
              accessibilityLabel="Đăng nhập"
            >
              <LoginCurve size={15} color={colors.white} variant="Linear" />
              <Text style={styles.loginChipText}>Đăng nhập</Text>
            </AnimatedPressable>
          ) : (
            <AnimatedPressable
              onPress={() => navigation.navigate('ProfileTab')}
              accessibilityRole="button"
              accessibilityLabel="Mở hồ sơ tài khoản"
            >
              <Avatar name={user.fullName} size={40} />
            </AnimatedPressable>
          )
        }
      />

      {businessesQuery.isLoading ? (
        <CardSkeletonList count={3} />
      ) : businessesQuery.isError ? (
        <View style={styles.padded}>
          <ErrorBanner
            message={`Không thể kết nối máy chủ: ${businessesQuery.error.message}`}
            onRetry={() => {
              void businessesQuery.refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={businesses}
          keyExtractor={(item) => item.id}
          renderItem={renderBusinessCard}
          ListHeaderComponent={renderListHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              refreshing={businessesQuery.isRefetching}
              onRefresh={() => {
                void businessesQuery.refetch();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Shop size={26} color={colors.brand} variant="Bulk" />}
              title="Chưa có cửa hàng nào"
              description="Thử đổi bộ lọc danh mục hoặc tải lại danh sách."
              actionLabel="Tải lại"
              onAction={() => {
                void businessesQuery.refetch();
              }}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  locationText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.brand,
  },
  loginChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.full,
  },
  loginChipText: {
    color: colors.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
  listHeaderWrap: {
    gap: 20,
    marginBottom: 16,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    paddingHorizontal: 16,
    paddingVertical: 13,
    ...shadows.card,
  },
  searchPillText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '400',
  },
  bleedScroll: {
    marginHorizontal: -spacing.md,
  },
  quickStrip: {
    gap: 8,
    paddingHorizontal: spacing.md,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    paddingVertical: 9,
    paddingHorizontal: 14,
    ...shadows.soft,
  },
  quickPillLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  sectionBlock: { gap: 11 },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  sectionSub: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  carouselContent: {
    gap: 12,
    paddingHorizontal: spacing.md,
  },
  featuredCard: {
    width: 268,
    borderRadius: 22,
    ...shadows.card,
  },
  featTop: {
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  featBottom: {
    marginTop: 'auto',
    padding: 14,
    gap: 2,
  },
  featTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.2,
  },
  featSub: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.84)',
    fontWeight: '500',
  },
  filterRow: {
    gap: 8,
    paddingHorizontal: spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  chipActive: {
    backgroundColor: colors.primary,
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.white,
  },
  padded: { flex: 1, padding: spacing.md },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
    gap: 16,
  },
  businessCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    overflow: 'hidden',
    ...shadows.card,
  },
  coverOverlayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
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
  instantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.brand,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  instantText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  coverOverlayBottom: {
    marginTop: 'auto',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  coverShopName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.3,
  },
  cardBody: {
    padding: 16,
    gap: 11,
  },
  businessDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  branchPreviewList: {
    gap: 5,
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  branchLine: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: HAIRLINE,
    borderTopColor: colors.separator,
  },
  branchCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  branchCountText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondary,
  },
  bookNowLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bookNowText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.brand,
  },
});
