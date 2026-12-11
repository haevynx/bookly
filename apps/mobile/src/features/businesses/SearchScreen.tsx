import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown2,
  ArrowRight2,
  Clock,
  CloseCircle,
  Element3,
  Flash,
  Location,
  MagicStar,
  Map as MapIcon,
  RowVertical,
  Scissor,
  SearchNormal1,
  Setting4,
  Star1,
} from '../../shared/components/Icons';
import { BusinessCategory } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicBusinessItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { BranchMapView } from './BranchMapView';
import { CoverImage } from '../../shared/components/CoverImage';
import { LocationPickerSheet } from '../../shared/components/LocationPickerSheet';
import {
  BottomSheetModal,
  Button,
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
  ToggleSwitch,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAppStore } from '../../shared/store/useAppStore';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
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
import { formatCategoryLabel } from '../../shared/utils/format';
import { formatDistanceKm, resolveReferenceCoords } from '../../shared/utils/geo';
import { formatAreaLabel } from '../../shared/utils/maps';
import { resolveEditorialCover } from '../../shared/utils/media';

type SortOption = 'default' | 'nearest' | 'rating' | 'branches' | 'name';

const SEARCH_CATEGORIES: Array<{
  label: string;
  value: BusinessCategory | undefined;
  renderIcon: (active: boolean, palette: AppColorPalette) => React.JSX.Element;
}> = [
  {
    label: 'Tất cả',
    value: undefined,
    renderIcon: (active, palette) => (
      <Element3
        size={14}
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
        size={14}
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
        size={14}
        color={active ? palette.primaryForeground : palette.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
];

export function SearchScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { language, t } = useI18n();
  const selectedCity = useAppStore((s) => s.selectedCity);

  const sortOptions: Array<{ key: SortOption; label: string }> = [
    { key: 'default', label: t.search.sortDefault },
    { key: 'nearest', label: language === 'vi' ? 'Gần tôi nhất' : 'Nearest' },
    {
      key: 'rating',
      label: language === 'vi' ? 'Đánh giá cao nhất' : 'Top rated',
    },
    { key: 'branches', label: t.search.sortBranches },
    { key: 'name', label: t.search.sortName },
  ];
  const selectedDistrict = useAppStore((s) => s.selectedDistrict);
  const gpsLocation = useAppStore((s) => s.gpsLocation);
  const setSelectedLocation = useAppStore((s) => s.setSelectedLocation);
  const pendingSearchPreset = useAppStore((s) => s.pendingSearchPreset);
  const setPendingSearchPreset = useAppStore((s) => s.setPendingSearchPreset);
  const startBookingForBranch = useBookingDraftStore(
    (s) => s.startBookingForBranch,
  );

  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState<BusinessCategory | undefined>(
    undefined,
  );
  const [instantConfirmOnly, setInstantConfirmOnly] = useState(false);
  const [availableTodayOnly, setAvailableTodayOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  // Consume quick discovery presets triggered from HomeScreen
  useEffect(() => {
    if (!pendingSearchPreset) return;
    if (pendingSearchPreset.keyword !== undefined) {
      setKeyword(pendingSearchPreset.keyword);
    }
    if (pendingSearchPreset.instantConfirmOnly !== undefined) {
      setInstantConfirmOnly(pendingSearchPreset.instantConfirmOnly);
    }
    setPendingSearchPreset(null);
  }, [pendingSearchPreset, setPendingSearchPreset]);

  const refCoords = gpsLocation
    ? { lat: gpsLocation.lat, lng: gpsLocation.lng }
    : resolveReferenceCoords(selectedCity, selectedDistrict);
  const apiSortBy =
    sortBy === 'nearest'
      ? 'nearest'
      : sortBy === 'rating'
        ? 'rating'
        : undefined;

  const searchQuery = useQuery({
    queryKey: [
      'businesses',
      'search',
      {
        keyword,
        city: selectedCity,
        district: selectedDistrict,
        category,
        availableTodayOnly,
        lat: refCoords.lat,
        lng: refCoords.lng,
        apiSortBy,
      },
    ],
    queryFn: () =>
      businessesApi.listBusinesses({
        search: keyword || undefined,
        city: selectedCity ?? undefined,
        district: selectedDistrict ?? undefined,
        category,
        availableToday: availableTodayOnly || undefined,
        lat: refCoords.lat,
        lng: refCoords.lng,
        sortBy: apiSortBy,
        page: 1,
        limit: 30,
      }),
  });

  const filteredBusinesses = useMemo(() => {
    const raw = searchQuery.data?.data ?? [];
    const list = instantConfirmOnly
      ? raw.filter((item) => item.branches.some((b) => b.autoConfirmBookings))
      : [...raw];

    if (sortBy === 'branches') {
      list.sort((a, b) => b.branches.length - a.branches.length);
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }
    return list;
  }, [instantConfirmOnly, searchQuery.data?.data, sortBy]);

  const activeFilterCount =
    (category ? 1 : 0) +
    (instantConfirmOnly ? 1 : 0) +
    (availableTodayOnly ? 1 : 0) +
    (sortBy !== 'default' ? 1 : 0) +
    (selectedDistrict ? 1 : 0);

  const resetAllFilters = () => {
    setCategory(undefined);
    setInstantConfirmOnly(false);
    setAvailableTodayOnly(false);
    setSortBy('default');
    setSelectedLocation(null, null);
  };

  const handleQuickSlotPress = (
    item: PublicBusinessItem,
    slotDate: string,
  ) => {
    const targetBranch =
      item.branches.find((b) => b.hasAvailableToday) ?? item.branches[0];
    if (!targetBranch) return;
    startBookingForBranch(
      {
        id: targetBranch.id,
        businessId: item.id,
        businessName: item.name,
        name: targetBranch.name,
        addressLine: targetBranch.addressLine,
        district: targetBranch.district,
        city: targetBranch.city,
        timezone: targetBranch.timezone,
        autoConfirmBookings: Boolean(targetBranch.autoConfirmBookings),
      },
      slotDate,
    );
    navigation.navigate('ServiceSelection', { branchId: targetBranch.id });
  };

  const renderItem = ({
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
      <FadeInView delay={Math.min(index * 35, 140)}>
        <AnimatedPressable
          onPress={() =>
            navigation.navigate('BusinessDetail', {
              businessIdOrSlug: item.id,
              businessName: item.name,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Xem cửa hàng ${item.name}`}
        >
          <Card style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.thumbWrap}>
                <CoverImage
                  uri={coverUri}
                  height={76}
                  borderRadius={14}
                  scrimOpacity={0.18}
                />
              </View>

              <View style={styles.cardContent}>
                <View style={styles.cardTop}>
                  <Text
                    style={[styles.name, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <ArrowRight2
                    size={16}
                    color={colors.textMuted}
                    variant="Linear"
                  />
                </View>

                <View style={styles.metaLine}>
                  <Text style={styles.categoryMeta} numberOfLines={1}>
                    {formatCategoryLabel(item.category)}
                  </Text>
                  {(item.reviewCount ?? 0) > 0 ? (
                    <View style={styles.ratingBadge}>
                      <Star1 size={11} color="#F59E0B" variant="Bold" />
                      <Text
                        style={[
                          styles.ratingBadgeText,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {(item.ratingAvg ?? 0).toFixed(1)}
                      </Text>
                    </View>
                  ) : null}
                  {formatDistanceKm(item.nearestDistanceKm) ? (
                    <Text
                      style={[
                        styles.distanceMeta,
                        { color: colors.brand },
                      ]}
                      numberOfLines={1}
                    >
                      {formatDistanceKm(item.nearestDistanceKm)}
                    </Text>
                  ) : null}
                  {hasInstantConfirm ? (
                    <Flash size={12} color={colors.brand} variant="Bold" />
                  ) : null}
                </View>

                {item.branches.slice(0, 1).map((b) => (
                  <View key={b.id} style={styles.addressRow}>
                    <Location
                      size={13}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                    <Text
                      style={[styles.address, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {b.name} · {b.district}
                      {item.branches.length > 1
                        ? ` (+${item.branches.length - 1})`
                        : `, ${b.city}`}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {item.nextAvailableSlots && item.nextAvailableSlots.length > 0 ? (
              <View
                style={[
                  styles.quickSlotsWrap,
                  { borderTopColor: colors.separator },
                ]}
              >
                <View style={styles.quickSlotsHeader}>
                  <Clock
                    size={12}
                    color={
                      item.hasAvailableToday ? colors.brand : colors.textMuted
                    }
                    variant="Bold"
                  />
                  <Text
                    style={[
                      styles.quickSlotsLabel,
                      {
                        color: item.hasAvailableToday
                          ? colors.brand
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {item.hasAvailableToday
                      ? 'Trống hôm nay'
                      : 'Sớm nhất ngày mai'}
                  </Text>
                </View>
                <View style={styles.quickSlotsRow}>
                  {item.nextAvailableSlots.slice(0, 4).map((slot) => (
                    <AnimatedPressable
                      key={`${item.id}-${slot.startAt}`}
                      style={[
                        styles.quickSlotPill,
                        {
                          backgroundColor: colors.brandSurface,
                          borderColor: `${colors.brand}30`,
                        },
                      ]}
                      onPress={() => handleQuickSlotPress(item, slot.date)}
                      accessibilityRole="button"
                      accessibilityLabel={`Đặt nhanh ${item.name} lúc ${slot.localStartTime}`}
                    >
                      <Text
                        style={[
                          styles.quickSlotText,
                          { color: colors.brand },
                        ]}
                      >
                        {slot.localStartTime}
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>
              </View>
            ) : null}
          </Card>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <LargeTitleHeader
        title={t.search.title}
        subtitle={t.search.subtitle}
        rightSlot={
          <AnimatedPressable
            onPress={() =>
              setViewMode((prev) => (prev === 'list' ? 'map' : 'list'))
            }
            style={[
              styles.mapToggleBtn,
              {
                backgroundColor:
                  viewMode === 'map' ? colors.brand : colors.surface,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              viewMode === 'map' ? 'Chuyển sang danh sách' : 'Xem trên bản đồ'
            }
          >
            {viewMode === 'map' ? (
              <RowVertical size={16} color={colors.white} variant="Bold" />
            ) : (
              <MapIcon size={16} color={colors.textPrimary} variant="Bold" />
            )}
            <Text
              style={[
                styles.mapToggleText,
                {
                  color:
                    viewMode === 'map' ? colors.white : colors.textPrimary,
                },
              ]}
            >
              {viewMode === 'map'
                ? language === 'vi'
                  ? 'Danh sách'
                  : 'List'
                : language === 'vi'
                  ? 'Bản đồ'
                  : 'Map'}
            </Text>
          </AnimatedPressable>
        }
      />

      <View style={styles.searchControls}>
        <View style={styles.searchBarRow}>
          <View style={[styles.searchField, { backgroundColor: colors.surface }]}>
            <SearchNormal1
              size={18}
              color={colors.textMuted}
              variant="Linear"
            />
            <TextInput
              style={[styles.input, { color: colors.textPrimary }]}
              value={keyword}
              onChangeText={setKeyword}
              placeholder={t.search.placeholder}
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
            />
            {keyword ? (
              <AnimatedPressable
                onPress={() => setKeyword('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t.common.close}
              >
                <CloseCircle
                  size={18}
                  color={colors.textMuted}
                  variant="Bold"
                />
              </AnimatedPressable>
            ) : null}
          </View>

          <AnimatedPressable
            style={[
              styles.filterBtn,
              {
                backgroundColor:
                  activeFilterCount > 0 ? colors.primary : colors.surface,
              },
            ]}
            onPress={() => setShowFilterSheet(true)}
            accessibilityRole="button"
            accessibilityLabel={t.search.filterTitle}
          >
            <Setting4
              size={20}
              color={
                activeFilterCount > 0
                  ? colors.primaryForeground
                  : colors.textPrimary
              }
              variant="Linear"
            />
            {activeFilterCount > 0 ? (
              <View
                style={[styles.filterBadge, { backgroundColor: colors.brand }]}
              >
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </AnimatedPressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <AnimatedPressable
            style={[
              styles.chip,
              {
                backgroundColor:
                  gpsLocation || selectedCity || selectedDistrict
                    ? colors.brandSurface
                    : colors.surface,
              },
            ]}
            onPress={() => setShowLocationPicker(true)}
            accessibilityRole="button"
          >
            <Location
              size={14}
              color={
                gpsLocation || selectedCity || selectedDistrict
                  ? colors.brand
                  : colors.textSecondary
              }
              variant="Bold"
            />
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    gpsLocation || selectedCity || selectedDistrict
                      ? colors.brand
                      : colors.textSecondary,
                },
              ]}
            >
              {gpsLocation
                ? gpsLocation.label
                : formatAreaLabel(selectedCity, selectedDistrict)}
            </Text>
            <ArrowDown2
              size={13}
              color={
                selectedCity || selectedDistrict
                  ? colors.brand
                  : colors.textMuted
              }
              variant="Linear"
            />
          </AnimatedPressable>

          <AnimatedPressable
            style={[
              styles.chip,
              {
                backgroundColor: availableTodayOnly
                  ? colors.brand
                  : colors.surface,
              },
            ]}
            onPress={() => setAvailableTodayOnly((prev) => !prev)}
            accessibilityRole="button"
            accessibilityState={{ selected: availableTodayOnly }}
          >
            <Clock
              size={14}
              color={availableTodayOnly ? colors.white : colors.brand}
              variant={availableTodayOnly ? 'Bold' : 'Linear'}
            />
            <Text
              style={[
                styles.chipText,
                {
                  color: availableTodayOnly
                    ? colors.white
                    : colors.textSecondary,
                },
              ]}
            >
              {language === 'vi' ? 'Trống hôm nay' : 'Open today'}
            </Text>
          </AnimatedPressable>

          {SEARCH_CATEGORIES.map((item) => {
            const active = category === item.value;
            return (
              <AnimatedPressable
                key={item.label}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                  },
                ]}
                onPress={() => setCategory(item.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {item.renderIcon(active, colors)}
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
                  {item.value === undefined ? t.common.all : item.label}
                </Text>
              </AnimatedPressable>
            );
          })}

          <AnimatedPressable
            style={[
              styles.chip,
              {
                backgroundColor: instantConfirmOnly
                  ? colors.primary
                  : colors.surface,
              },
            ]}
            onPress={() => setInstantConfirmOnly((prev) => !prev)}
            accessibilityRole="button"
            accessibilityState={{ selected: instantConfirmOnly }}
          >
            <Flash
              size={14}
              color={
                instantConfirmOnly ? colors.primaryForeground : colors.brand
              }
              variant="Bold"
            />
            <Text
              style={[
                styles.chipText,
                {
                  color: instantConfirmOnly
                    ? colors.primaryForeground
                    : colors.textSecondary,
                },
              ]}
            >
              {t.home.instantConfirm}
            </Text>
          </AnimatedPressable>
        </ScrollView>
      </View>

      {searchQuery.isPending ||
      (searchQuery.isFetching && !manualRefreshing) ? (
        <CardSkeletonList count={4} />
      ) : searchQuery.isError ? (
        <View style={styles.errorCenterWrap}>
          <ErrorBanner
            message={searchQuery.error.message}
            onRetry={() => {
              void searchQuery.refetch();
            }}
          />
        </View>
      ) : viewMode === 'map' ? (
        <BranchMapView
          businesses={filteredBusinesses}
          userCoords={refCoords}
          onSelectBranch={(branchId, branchName) =>
            navigation.navigate('BranchDetail', { branchId, branchName })
          }
        />
      ) : (
        <FlatList
          data={filteredBusinesses}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
              refreshing={manualRefreshing}
              onRefresh={() => {
                setManualRefreshing(true);
                void searchQuery.refetch().finally(() => {
                  setManualRefreshing(false);
                });
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={
                <SearchNormal1
                  size={24}
                  color={colors.brand}
                  variant="Bulk"
                />
              }
              title={t.search.emptyTitle}
              description={t.search.emptyDesc}
              actionLabel={
                activeFilterCount > 0 || selectedCity
                  ? t.search.resetFilters
                  : undefined
              }
              onAction={
                activeFilterCount > 0 || selectedCity
                  ? resetAllFilters
                  : undefined
              }
            />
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

      <BottomSheetModal
        visible={showFilterSheet}
        title={t.search.filterTitle}
        onClose={() => setShowFilterSheet(false)}
      >
        <View style={styles.sheetSection}>
          <Text style={[styles.sheetLabel, { color: colors.textSecondary }]}>
            {t.search.categoryLabel}
          </Text>
          <View style={styles.sheetPillRow}>
            {SEARCH_CATEGORIES.map((item) => {
              const active = category === item.value;
              return (
                <AnimatedPressable
                  key={item.label}
                  style={[
                    styles.sheetPill,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceMuted,
                    },
                  ]}
                  onPress={() => setCategory(item.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.sheetPillText,
                      {
                        color: active
                          ? colors.primaryForeground
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {item.value === undefined ? t.common.all : item.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <View style={styles.sheetSection}>
          <Text style={[styles.sheetLabel, { color: colors.textSecondary }]}>
            {t.search.sortLabel}
          </Text>
          <View style={styles.sheetPillRow}>
            {sortOptions.map((opt) => {
              const active = sortBy === opt.key;
              return (
                <AnimatedPressable
                  key={opt.key}
                  style={[
                    styles.sheetPill,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceMuted,
                    },
                  ]}
                  onPress={() => setSortBy(opt.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.sheetPillText,
                      {
                        color: active
                          ? colors.primaryForeground
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.sheetSwitchRow,
            { borderColor: colors.separator },
          ]}
        >
          <View style={styles.sheetSwitchCol}>
            <Text
              style={[styles.sheetSwitchTitle, { color: colors.textPrimary }]}
            >
              {t.search.instantSwitchTitle}
            </Text>
            <Text
              style={[styles.sheetSwitchSub, { color: colors.textMuted }]}
            >
              {t.search.instantSwitchSub}
            </Text>
          </View>
          <ToggleSwitch
            value={instantConfirmOnly}
            onValueChange={setInstantConfirmOnly}
            accessibilityLabel={t.search.instantSwitchTitle}
          />
        </View>

        <View style={styles.sheetFooter}>
          <Button
            variant="secondary"
            label={t.common.reset}
            style={styles.sheetResetBtn}
            onPress={() => {
              resetAllFilters();
              setShowFilterSheet(false);
            }}
          />
          <Button
            variant="brand"
            label={t.search.viewResults(filteredBusinesses.length)}
            style={styles.sheetApplyBtn}
            onPress={() => setShowFilterSheet(false)}
          />
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  mapToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
    ...shadows.soft,
  },
  mapToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  searchControls: {
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    gap: 10,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radii.full,
    paddingHorizontal: 16,
    minHeight: 48,
    ...shadows.soft,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
  },
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...shadows.soft,
  },
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: staticColors.white,
    fontVariant: ['tabular-nums'],
  },
  chips: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.full,
    ...shadows.soft,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  padded: { padding: spacing.md },
  errorCenterWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    gap: 12,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
  },
  card: { padding: 14, overflow: 'hidden' },
  cardRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  thumbWrap: { width: 76, height: 76, flexShrink: 0 },
  cardContent: { flex: 1, minWidth: 0, gap: 4 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  categoryMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: staticColors.brand,
    flexShrink: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  ratingBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  distanceMeta: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  name: { flex: 1, fontSize: 16.5, fontWeight: '700' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  address: { flex: 1, fontSize: 13 },
  sheetSection: { gap: 10 },
  sheetLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sheetPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sheetPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.full,
  },
  sheetPillText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  sheetSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: HAIRLINE,
    borderBottomWidth: HAIRLINE,
  },
  sheetSwitchCol: { flex: 1, gap: 2 },
  sheetSwitchTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  sheetSwitchSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  sheetResetBtn: { flex: 1 },
  sheetApplyBtn: { flex: 2 },
  quickSlotsWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
    gap: 7,
  },
  quickSlotsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickSlotsLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  quickSlotsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  quickSlotPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: HAIRLINE,
  },
  quickSlotText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
