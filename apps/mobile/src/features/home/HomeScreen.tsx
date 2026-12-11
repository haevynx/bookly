import React, { useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown2,
  ArrowRight2,
  Clock,
  Drop,
  Element3,
  Flash,
  Location,
  LoginCurve,
  Magicpen,
  MagicStar,
  Routing2,
  Scissor,
  SearchNormal1,
  Shop,
  Star1,
  TicketDiscount,
} from '../../shared/components/Icons';
import { BookingStatus, BusinessCategory } from '@bookly/shared-types';
import type {
  CustomerTabParamList,
  RootStackParamList,
} from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicBusinessItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { CoverImage } from '../../shared/components/CoverImage';
import { FavoriteHeartButton } from '../../shared/components/FavoriteHeartButton';
import { GlassSurface } from '../../shared/components/GlassSurface';
import { LocationPickerSheet } from '../../shared/components/LocationPickerSheet';
import {
  Avatar,
  BusinessCardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
} from '../../shared/components/ui';
import { useFavorites } from '../../shared/hooks/useFavorites';
import { useI18n } from '../../shared/i18n';
import { useAppStore } from '../../shared/store/useAppStore';
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import {
  colors as staticColors,
  HAIRLINE,
  radii,
  shadows,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';
import { formatCategoryLabel, formatIsoDateTime } from '../../shared/utils/format';
import { formatDistanceKm, resolveReferenceCoords } from '../../shared/utils/geo';
import {
  getCurrentDevicePosition,
  isWithinMeters,
  reverseGeocodePosition,
} from '../../shared/utils/gps';
import { requestNotificationPermission } from '../../shared/utils/permissions';
import { formatAreaLabel, promptOpenMaps } from '../../shared/utils/maps';
import { resolveEditorialCover } from '../../shared/utils/media';
import { saveOfflineBookings } from '../../shared/storage/offlineBookingCache';

function formatCountdownLabel(startAtIso: string): string {
  const diffMs = new Date(startAtIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Đang diễn ra';
  const totalMins = Math.floor(diffMs / 60_000);
  if (totalMins < 60) return `Còn ${totalMins} phút`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours < 24) {
    return mins > 0 ? `Còn ${hours} giờ ${mins} phút` : `Còn ${hours} giờ`;
  }
  const days = Math.floor(hours / 24);
  return `Còn ${days} ngày nữa`;
}

type HomeNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'HomeTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const CATEGORY_FILTERS: Array<{
  label: string;
  value: BusinessCategory | undefined;
  renderIcon: (active: boolean, palette: AppColorPalette) => React.JSX.Element;
}> = [
  {
    label: 'Tất cả',
    value: undefined,
    renderIcon: (active, palette) => (
      <Element3
        size={15}
        color={active ? palette.primaryForeground : palette.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
  {
    label: 'Barber Shop',
    value: BusinessCategory.BARBER_SHOP,
    renderIcon: (active, palette) => (
      <Scissor
        size={15}
        color={active ? palette.primaryForeground : palette.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
  {
    label: 'Hair Salon',
    value: BusinessCategory.HAIR_SALON,
    renderIcon: (active, palette) => (
      <MagicStar
        size={15}
        color={active ? palette.primaryForeground : palette.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
];

const QUICK_STYLES = [
  {
    label: 'Skin Fade',
    preset: { keyword: 'Fade' },
    renderIcon: (palette: AppColorPalette) => (
      <Scissor size={15} color={palette.brand} variant="Bulk" />
    ),
  },
  {
    label: 'Cắt & Gội',
    preset: { keyword: 'Barber' },
    renderIcon: (palette: AppColorPalette) => (
      <Drop size={15} color={palette.brand} variant="Bulk" />
    ),
  },
  {
    label: 'Nhuộm / Uốn',
    preset: { keyword: 'Salon' },
    renderIcon: (palette: AppColorPalette) => (
      <Magicpen size={15} color={palette.brand} variant="Bulk" />
    ),
  },
  {
    label: 'Xác nhận ngay',
    preset: { instantConfirmOnly: true },
    renderIcon: (palette: AppColorPalette) => (
      <Flash size={15} color={palette.brand} variant="Bulk" />
    ),
  },
] as const;

export function HomeScreen(): React.JSX.Element {
  const navigation = useNavigation<HomeNavProp>();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);
  const selectedCity = useAppStore((s) => s.selectedCity);
  const selectedDistrict = useAppStore((s) => s.selectedDistrict);
  const gpsLocation = useAppStore((s) => s.gpsLocation);
  const hydrated = useAppStore((s) => s.hydrated);
  const setSelectedLocation = useAppStore((s) => s.setSelectedLocation);
  const setPendingSearchPreset = useAppStore((s) => s.setPendingSearchPreset);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [autoLocating, setAutoLocating] = useState(false);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  // Wait for persisted preferences hydration, then resolve/refresh GPS once per launch.
  // Note: Read `hasAttemptedAutoGps` imperatively via getState() so flipping it
  // does NOT re-trigger this effect's cleanup and cancel the in-flight GPS request.
  useEffect(() => {
    if (!hydrated) return;
    const store = useAppStore.getState();
    if (store.hasAttemptedAutoGps) return;
    store.markAutoGpsAttempted();

    let active = true;
    const existingGps = store.gpsLocation;

    void (async () => {
      if (!existingGps) {
        setAutoLocating(true);
      }

      try {
        const res = await getCurrentDevicePosition();
        if (active && res.ok) {
          const latestGps = useAppStore.getState().gpsLocation;
          const movedEnough =
            !latestGps || !isWithinMeters(res.position, latestGps, 250);

          if (movedEnough) {
            const place = await reverseGeocodePosition(
              res.position.lat,
              res.position.lng,
              useAppStore.getState().language,
            );
            if (active) {
              useAppStore.getState().setGpsLocation({
                lat: res.position.lat,
                lng: res.position.lng,
                label: place.label,
                fullAddress: place.fullAddress,
              });
            }
          }
        }
      } finally {
        if (active) {
          setAutoLocating(false);
          // Prompt notification permission sequentially after GPS so OS dialogs never collide
          await requestNotificationPermission({ promptSettingsOnDeny: false });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [hydrated]);
  const [selectedCategory, setSelectedCategory] = useState<
    BusinessCategory | undefined
  >(undefined);
  const { favorites, isFavorite, toggleFavorite } = useFavorites();
  const refCoords = gpsLocation
    ? { lat: gpsLocation.lat, lng: gpsLocation.lng }
    : resolveReferenceCoords(selectedCity, selectedDistrict);
  const activeLocationLabel = gpsLocation
    ? gpsLocation.label
    : autoLocating
      ? language === 'vi'
        ? 'Đang định vị...'
        : 'Locating...'
      : formatAreaLabel(selectedCity, selectedDistrict);

  const businessesQuery = useQuery({
    queryKey: [
      'businesses',
      {
        category: selectedCategory,
        city: selectedCity,
        district: selectedDistrict,
        lat: refCoords.lat,
        lng: refCoords.lng,
      },
    ],
    queryFn: () =>
      businessesApi.listBusinesses({
        category: selectedCategory,
        city: selectedCity ?? undefined,
        district: selectedDistrict ?? undefined,
        lat: refCoords.lat,
        lng: refCoords.lng,
        page: 1,
        limit: 20,
      }),
  });

  const businesses = businessesQuery.data?.data ?? [];

  const upcomingBookingsQuery = useQuery({
    queryKey: ['myBookings', 'upcoming', 'homePreview'],
    queryFn: async () => {
      const res = await bookingsApi.listMyBookings({
        scope: 'upcoming',
        page: 1,
        limit: 5,
      });
      void saveOfflineBookings(res.data);
      return res;
    },
    enabled: authStatus === 'authenticated',
    staleTime: 60_000,
  });

  const nextUpcomingBooking = (upcomingBookingsQuery.data?.data ?? []).find(
    (b) =>
      b.status === BookingStatus.CONFIRMED ||
      b.status === BookingStatus.PENDING ||
      b.status === BookingStatus.IN_PROGRESS,
  );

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
    const primaryBranchId = item.branches[0]?.id;
    const distanceLabel = formatDistanceKm(item.nearestDistanceKm);
    const hasRating = (item.reviewCount ?? 0) > 0;

    return (
      <FadeInView delay={Math.min(index * 45, 160)}>
        <AnimatedPressable
          style={[styles.businessCard, { backgroundColor: colors.surface }]}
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
              <View style={styles.coverOverlayLeft}>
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
                  <View
                    style={[
                      styles.instantBadge,
                      { backgroundColor: colors.brand },
                    ]}
                  >
                    <Flash size={11} color={colors.white} variant="Bold" />
                    <Text style={styles.instantText}>
                      {t.home.instantConfirm}
                    </Text>
                  </View>
                ) : null}
              </View>
              {primaryBranchId ? (
                <FavoriteHeartButton
                  favorited={isFavorite(primaryBranchId)}
                  onPress={() =>
                    toggleFavorite(primaryBranchId, () =>
                      navigation.navigate('Login'),
                    )
                  }
                />
              ) : null}
            </View>

            <View style={styles.coverOverlayBottom}>
              <Text style={styles.coverShopName} numberOfLines={1}>
                {item.name}
              </Text>
              {hasRating || distanceLabel ? (
                <View style={styles.coverMetaRow}>
                  {hasRating ? (
                    <View style={styles.ratingInline}>
                      <Star1 size={13} color="#F59E0B" variant="Bold" />
                      <Text style={styles.ratingInlineText}>
                        {(item.ratingAvg ?? 0).toFixed(1)} ({item.reviewCount})
                      </Text>
                    </View>
                  ) : null}
                  {hasRating && distanceLabel ? (
                    <Text style={styles.coverMetaDot}>·</Text>
                  ) : null}
                  {distanceLabel ? (
                    <Text style={styles.coverMetaDistance}>
                      {distanceLabel}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          </CoverImage>

          <View style={styles.cardBody}>
            {item.description ? (
              <Text
                style={[styles.businessDesc, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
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
                    <Text
                      style={[
                        styles.branchLine,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {branch.name} · {branch.district}, {branch.city}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View
              style={[
                styles.cardFooter,
                { borderTopColor: colors.separator },
              ]}
            >
              <View style={styles.branchCountRow}>
                <Shop size={14} color={colors.secondary} variant="Bulk" />
                <Text
                  style={[styles.branchCountText, { color: colors.secondary }]}
                >
                  {t.home.branchesOpen(item.branches.length)}
                </Text>
              </View>
              <View style={styles.bookNowLink}>
                <Text style={[styles.bookNowText, { color: colors.brand }]}>
                  {t.home.viewAndBook}
                </Text>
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
      <AnimatedPressable
        style={[styles.searchPill, { backgroundColor: colors.surface }]}
        onPress={() => navigation.navigate('SearchTab')}
        accessibilityRole="button"
        accessibilityLabel={t.home.searchPlaceholder}
      >
        <SearchNormal1 size={18} color={colors.textMuted} variant="Linear" />
        <Text
          style={[styles.searchPillText, { color: colors.textMuted }]}
          numberOfLines={1}
        >
          {t.home.searchPlaceholder}
        </Text>
      </AnimatedPressable>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickStrip}
        style={styles.bleedScroll}
      >
        {QUICK_STYLES.map((item) => (
          <AnimatedPressable
            key={item.label}
            style={[styles.quickPill, { backgroundColor: colors.surface }]}
            onPress={() => {
              setPendingSearchPreset(item.preset);
              navigation.navigate('SearchTab');
            }}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            {item.renderIcon(colors)}
            <Text
              style={[styles.quickPillLabel, { color: colors.textPrimary }]}
            >
              {item.label}
            </Text>
          </AnimatedPressable>
        ))}
      </ScrollView>

      {nextUpcomingBooking ? (
        <AnimatedPressable
          style={[
            styles.upcomingCard,
            { backgroundColor: colors.surface, borderColor: colors.brand },
          ]}
          onPress={() =>
            navigation.navigate('BookingDetail', {
              bookingId: nextUpcomingBooking.id,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Xem lịch hẹn sắp tới tại ${nextUpcomingBooking.branch.name}`}
        >
          <View style={styles.upcomingTop}>
            <View style={styles.upcomingLivePill}>
              <Clock size={12} color={colors.white} variant="Bold" />
              <Text style={styles.upcomingLiveText}>
                {formatCountdownLabel(nextUpcomingBooking.startAt)}
              </Text>
            </View>
            <Text style={[styles.upcomingCode, { color: colors.textMuted }]}>
              {nextUpcomingBooking.bookingCode}
            </Text>
          </View>

          <Text
            style={[styles.upcomingShop, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {nextUpcomingBooking.branch.name}
          </Text>
          <Text
            style={[styles.upcomingMeta, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {formatIsoDateTime(nextUpcomingBooking.startAt)} ·{' '}
            {nextUpcomingBooking.staff.displayName}
          </Text>

          <View style={styles.upcomingActions}>
            <View
              style={[
                styles.upcomingQrBtn,
                { backgroundColor: colors.brandSurface },
              ]}
            >
              <TicketDiscount size={14} color={colors.brand} variant="Bold" />
              <Text style={[styles.upcomingBtnText, { color: colors.brand }]}>
                Mã QR & Chi tiết
              </Text>
            </View>
            <AnimatedPressable
              style={[
                styles.upcomingDirBtn,
                { backgroundColor: colors.surfaceMuted },
              ]}
              onPress={() =>
                promptOpenMaps({
                  label: nextUpcomingBooking.branch.name,
                  addressLine: nextUpcomingBooking.branch.addressLine,
                  district: nextUpcomingBooking.branch.district,
                  city: nextUpcomingBooking.branch.city,
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Chỉ đường tới tiệm"
            >
              <Routing2 size={14} color={colors.textPrimary} variant="Bold" />
              <Text
                style={[styles.upcomingBtnText, { color: colors.textPrimary }]}
              >
                Chỉ đường
              </Text>
            </AnimatedPressable>
          </View>
        </AnimatedPressable>
      ) : null}

      {favorites.length > 0 ? (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeadingRow}>
            <Text
              style={[styles.sectionHeading, { color: colors.textPrimary }]}
            >
              Tiệm đã lưu
            </Text>
            <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
              {favorites.length} chi nhánh
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
            style={styles.bleedScroll}
          >
            {favorites.map((fav) => (
              <AnimatedPressable
                key={fav.branchId}
                style={[styles.savedCard, { backgroundColor: colors.surface }]}
                onPress={() =>
                  navigation.navigate('BranchDetail', {
                    branchId: fav.branchId,
                    branchName: fav.branchName,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={fav.branchName}
              >
                <View style={styles.savedTop}>
                  <Text
                    style={[styles.savedTitle, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {fav.branchName}
                  </Text>
                  {fav.reviewCount > 0 ? (
                    <View style={styles.savedRating}>
                      <Star1 size={12} color="#F59E0B" variant="Bold" />
                      <Text
                        style={[
                          styles.savedRatingText,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {fav.ratingAvg.toFixed(1)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  style={[styles.savedSub, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {fav.addressLine}, {fav.district}
                </Text>
              </AnimatedPressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {businesses.length > 0 ? (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeadingRow}>
            <Text
              style={[styles.sectionHeading, { color: colors.textPrimary }]}
            >
              {t.home.featured}
            </Text>
            <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
              {t.home.curated}
            </Text>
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
                  accessibilityLabel={shop.name}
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
                          : t.home.branchesOpen(shop.branches.length)}
                      </Text>
                    </View>
                  </CoverImage>
                </AnimatedPressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
            {t.home.exploreNearby}
          </Text>
          <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
            {t.home.shopsCount(businesses.length)}
          </Text>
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
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                  },
                ]}
                onPress={() => setSelectedCategory(filter.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {filter.renderIcon(active, colors)}
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active
                        ? colors.primaryForeground
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {filter.value === undefined ? t.common.all : filter.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <LargeTitleHeader
        eyebrow={
          <AnimatedPressable
            style={styles.locationPill}
            onPress={() => setShowLocationPicker(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={activeLocationLabel}
          >
            <Location size={13} color={colors.brand} variant="Bold" />
            <Text
              style={[styles.locationText, { color: colors.brand }]}
              numberOfLines={1}
            >
              {activeLocationLabel}
            </Text>
            <ArrowDown2 size={13} color={colors.brand} variant="Linear" />
          </AnimatedPressable>
        }
        title={user ? user.fullName : t.home.discoverTitle}
        rightSlot={
          !user ? (
            <AnimatedPressable
              style={[styles.loginChip, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
              accessibilityLabel={t.home.login}
            >
              <LoginCurve
                size={15}
                color={colors.primaryForeground}
                variant="Linear"
              />
              <Text
                style={[
                  styles.loginChipText,
                  { color: colors.primaryForeground },
                ]}
              >
                {t.home.login}
              </Text>
            </AnimatedPressable>
          ) : (
            <AnimatedPressable
              onPress={() => navigation.navigate('ProfileTab')}
              accessibilityRole="button"
              accessibilityLabel={t.tabs.profile}
            >
              <Avatar name={user.fullName} uri={user.avatarUrl} size={40} />
            </AnimatedPressable>
          )
        }
      />

      {businessesQuery.isError ? (
        <View style={styles.errorCenterWrap}>
          <ErrorBanner
            message={businessesQuery.error.message}
            onRetry={() => {
              void businessesQuery.refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={
            businessesQuery.isPending ||
            (businessesQuery.isFetching && !manualRefreshing)
              ? []
              : businesses
          }
          keyExtractor={(item) => item.id}
          renderItem={renderBusinessCard}
          ListHeaderComponent={renderListHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
              refreshing={manualRefreshing}
              onRefresh={() => {
                setManualRefreshing(true);
                void businessesQuery.refetch().finally(() => {
                  setManualRefreshing(false);
                });
              }}
            />
          }
          ListEmptyComponent={
            businessesQuery.isPending ||
            (businessesQuery.isFetching && !manualRefreshing) ? (
              <BusinessCardSkeletonList count={2} />
            ) : (
              <EmptyState
                icon={<Shop size={26} color={colors.brand} variant="Bulk" />}
                title={t.home.emptyAreaTitle}
                description={t.home.emptyAreaDesc}
                actionLabel={
                  selectedCity || selectedDistrict
                    ? t.home.viewAllAreas
                    : t.common.retry
                }
                onAction={() => {
                  if (selectedCity || selectedDistrict) {
                    setSelectedLocation(null, null);
                  } else {
                    void businessesQuery.refetch();
                  }
                }}
              />
            )
          }
        />
      )}

      <LocationPickerSheet
        visible={showLocationPicker}
        selectedCity={selectedCity}
        selectedDistrict={selectedDistrict}
        onSelect={setSelectedLocation}
        onClose={() => setShowLocationPicker(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  locationText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  loginChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.full,
  },
  loginChipText: {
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
    borderRadius: radii.full,
    paddingHorizontal: 16,
    paddingVertical: 13,
    ...shadows.card,
  },
  searchPillText: {
    flex: 1,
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
    borderRadius: radii.full,
    paddingVertical: 9,
    paddingHorizontal: 14,
    ...shadows.soft,
  },
  quickPillLabel: {
    fontSize: 13.5,
    fontWeight: '600',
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
    letterSpacing: -0.4,
  },
  sectionSub: {
    fontSize: 12.5,
    fontWeight: '500',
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
    color: staticColors.white,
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
    ...shadows.soft,
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  padded: { flex: 1, padding: spacing.md },
  errorCenterWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
    gap: 16,
  },
  businessCard: {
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
  coverOverlayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  coverMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingInlineText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  coverMetaDot: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 12.5,
  },
  coverMetaDistance: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  savedCard: {
    width: 224,
    borderRadius: 16,
    padding: 13,
    gap: 4,
    ...shadows.soft,
  },
  savedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  savedTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
  },
  savedRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  savedRatingText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  savedSub: {
    fontSize: 12.5,
  },
  glassPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  glassPillText: {
    color: staticColors.white,
    fontSize: 11.5,
    fontWeight: '600',
  },
  instantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  instantText: {
    color: staticColors.white,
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
    color: staticColors.white,
    letterSpacing: -0.3,
  },
  cardBody: {
    padding: 16,
    gap: 11,
  },
  businessDesc: {
    fontSize: 14,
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
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: HAIRLINE,
  },
  branchCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  branchCountText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bookNowLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bookNowText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  upcomingCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    gap: 6,
    ...shadows.card,
  },
  upcomingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  upcomingLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: staticColors.brand,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  upcomingLiveText: {
    color: staticColors.white,
    fontSize: 11.5,
    fontWeight: '700',
  },
  upcomingCode: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  upcomingShop: {
    fontSize: 16.5,
    fontWeight: '700',
    marginTop: 2,
  },
  upcomingMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  upcomingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  upcomingQrBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
  },
  upcomingDirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  upcomingBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
