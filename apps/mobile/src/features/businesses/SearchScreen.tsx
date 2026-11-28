import React, { useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight2,
  CloseCircle,
  Element3,
  Location,
  MagicStar,
  Scissor,
  SearchNormal1,
} from 'iconsax-react-nativejs';
import { BusinessCategory } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicBusinessItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { CoverImage } from '../../shared/components/CoverImage';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  LargeTitleHeader,
} from '../../shared/components/ui';
import {
  colors,
  radii,
  shadows,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';
import { formatCategoryLabel } from '../../shared/utils/format';
import { resolveEditorialCover } from '../../shared/utils/media';

const SEARCH_CATEGORIES: Array<{
  label: string;
  value: BusinessCategory | undefined;
  renderIcon: (active: boolean) => React.JSX.Element;
}> = [
  {
    label: 'Tất cả',
    value: undefined,
    renderIcon: (active) => (
      <Element3
        size={14}
        color={active ? colors.white : colors.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
  {
    label: 'Barber',
    value: BusinessCategory.BARBER_SHOP,
    renderIcon: (active) => (
      <Scissor
        size={14}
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
        size={14}
        color={active ? colors.white : colors.textSecondary}
        variant={active ? 'Bold' : 'Linear'}
      />
    ),
  },
];

export function SearchScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [keyword, setKeyword] = useState('');
  const [district, setDistrict] = useState('');
  const [category, setCategory] = useState<BusinessCategory | undefined>(
    undefined,
  );

  const searchQuery = useQuery({
    queryKey: ['businesses', 'search', { keyword, district, category }],
    queryFn: () =>
      businessesApi.listBusinesses({
        search: keyword || undefined,
        district: district || undefined,
        category,
        page: 1,
        limit: 20,
      }),
  });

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
                  height={72}
                  borderRadius={14}
                  scrimOpacity={0.18}
                />
              </View>

              <View style={styles.cardContent}>
                <View style={styles.cardTop}>
                  <Text style={styles.categoryMeta}>
                    {formatCategoryLabel(item.category)} · {item.branches.length}{' '}
                    cơ sở
                  </Text>
                  <ArrowRight2
                    size={16}
                    color={colors.textMuted}
                    variant="Linear"
                  />
                </View>

                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>

                {item.branches.slice(0, 2).map((b) => (
                  <View key={b.id} style={styles.addressRow}>
                    <Location
                      size={13}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                    <Text style={styles.address} numberOfLines={1}>
                      {b.name} · {b.district}, {b.city}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </Card>
        </AnimatedPressable>
      </FadeInView>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LargeTitleHeader
        title="Tìm kiếm"
        subtitle="Barber Shop & Hair Salon theo tên hoặc khu vực"
      />

      <View style={styles.searchControls}>
        <View style={styles.searchField}>
          <SearchNormal1 size={18} color={colors.textMuted} variant="Linear" />
          <TextInput
            style={styles.input}
            value={keyword}
            onChangeText={setKeyword}
            placeholder="Tên tiệm, dịch vụ, đường..."
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
          />
          {keyword ? (
            <AnimatedPressable
              onPress={() => setKeyword('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa"
            >
              <CloseCircle size={18} color={colors.textMuted} variant="Bold" />
            </AnimatedPressable>
          ) : null}
        </View>

        <View style={styles.searchField}>
          <Location size={18} color={colors.textMuted} variant="Linear" />
          <TextInput
            style={styles.input}
            value={district}
            onChangeText={setDistrict}
            placeholder="Khu vực (Quận 1, Quận 7, Bình Thạnh...)"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
          />
          {district ? (
            <AnimatedPressable
              onPress={() => setDistrict('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Xóa khu vực"
            >
              <CloseCircle size={18} color={colors.textMuted} variant="Bold" />
            </AnimatedPressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {SEARCH_CATEGORIES.map((item) => {
            const active = category === item.value;
            return (
              <AnimatedPressable
                key={item.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCategory(item.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {item.renderIcon(active)}
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      </View>

      {searchQuery.isLoading ? (
        <CardSkeletonList count={3} />
      ) : searchQuery.isError ? (
        <View style={styles.padded}>
          <ErrorBanner
            message={searchQuery.error.message}
            onRetry={() => {
              void searchQuery.refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={searchQuery.data?.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState
              icon={
                <SearchNormal1
                  size={24}
                  color={colors.brand}
                  variant="Bulk"
                />
              }
              title="Không tìm thấy cửa hàng phù hợp"
              description="Thử từ khóa khác hoặc xóa bộ lọc khu vực."
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  searchControls: {
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    gap: 10,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radii.full,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    minHeight: 46,
    ...shadows.soft,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.textPrimary,
  },
  chips: { flexDirection: 'row', gap: 8, paddingTop: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 13.5, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: colors.white },
  padded: { padding: spacing.md },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    gap: 12,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
  },
  card: { padding: 14 },
  cardRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  thumbWrap: { width: 72, height: 72 },
  cardContent: { flex: 1, gap: 4 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand,
  },
  name: { fontSize: 16.5, fontWeight: '700', color: colors.textPrimary },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  address: { flex: 1, fontSize: 13, color: colors.textSecondary },
});
