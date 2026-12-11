import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Alert } from '../../shared/components/AlertDialog';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight2,
  Calendar,
  Clock,
  Heart,
  Location,
  NotificationBing,
  Star1,
  Trash,
} from '../../shared/components/Icons';
import { WaitlistStatus } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { waitlistApi } from '../../shared/api/waitlistApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { FavoriteHeartButton } from '../../shared/components/FavoriteHeartButton';
import {
  Button,
  Card,
  CardSkeletonList,
  EmptyState,
  ScreenHeader,
  SegmentedControl,
  StatusBadge,
} from '../../shared/components/ui';
import { FAVORITES_QUERY_KEY, useFavorites } from '../../shared/hooks/useFavorites';
import { useI18n } from '../../shared/i18n';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { HAIRLINE, spacing } from '../../shared/theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'SavedAndWaitlist'>;

export function SavedAndWaitlistScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { language } = useI18n();
  const isVi = language === 'vi';

  const [tab, setTab] = useState<'favorites' | 'waitlist'>(
    route.params?.initialTab ?? 'favorites',
  );

  const { favorites, isLoading: favLoading, toggleFavorite } = useFavorites();

  const waitlistQuery = useQuery({
    queryKey: ['myWaitlist'],
    queryFn: () => waitlistApi.listMyWaitlist(),
  });

  const cancelWaitlistMutation = useMutation({
    mutationFn: (entryId: string) => waitlistApi.cancelWaitlist(entryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['myWaitlist'] });
    },
    onError: (err) => {
      Alert.alert(isVi ? 'Lỗi' : 'Error', err.message);
    },
  });

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: FAVORITES_QUERY_KEY });
    void waitlistQuery.refetch();
  };

  const tabOptions = [
    {
      key: 'favorites' as const,
      label: isVi
        ? `Tiệm đã lưu (${favorites.length})`
        : `Saved (${favorites.length})`,
    },
    {
      key: 'waitlist' as const,
      label: isVi
        ? `Danh sách chờ (${(waitlistQuery.data ?? []).length})`
        : `Waitlist (${(waitlistQuery.data ?? []).length})`,
    },
  ];

  const waitlistEntries = waitlistQuery.data ?? [];

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={isVi ? 'Đã lưu & Danh sách chờ' : 'Saved & Waitlist'}
        subtitle={
          isVi
            ? 'Các chi nhánh yêu thích và thông báo slot trống của bạn'
            : 'Your favorite branches and active slot alerts'
        }
        onBack={() => navigation.goBack()}
      />

      <View style={styles.segmentWrap}>
        <SegmentedControl
          options={tabOptions}
          value={tab}
          onChange={setTab}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            tintColor={colors.brand}
            colors={[colors.brand]}
            progressBackgroundColor={colors.surface}
            refreshing={waitlistQuery.isRefetching}
            onRefresh={handleRefresh}
          />
        }
      >
        {tab === 'favorites' ? (
          favLoading ? (
            <CardSkeletonList count={3} />
          ) : favorites.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Heart size={26} color={colors.brand} variant="Bulk" />}
                title={isVi ? 'Chưa lưu tiệm yêu thích nào' : 'No saved shops yet'}
                description={
                  isVi
                    ? 'Chạm biểu tượng trái tim ở bất kỳ tiệm nào để lưu lại và đặt nhanh lần sau.'
                    : 'Tap the heart icon on any shop to save it for quick booking.'
                }
                actionLabel={isVi ? 'Khám phá tiệm ngay' : 'Explore shops'}
                onAction={() =>
                  navigation.navigate('CustomerTabs', { screen: 'HomeTab' })
                }
              />
            </Card>
          ) : (
            favorites.map((fav, idx) => (
              <FadeInView key={fav.branchId} delay={Math.min(idx * 40, 160)}>
                <AnimatedPressable
                  onPress={() =>
                    navigation.navigate('BranchDetail', {
                      branchId: fav.branchId,
                      branchName: fav.branchName,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={fav.branchName}
                >
                  <Card style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={styles.titleCol}>
                        <Text
                          style={[
                            styles.eyebrow,
                            { color: colors.brand },
                          ]}
                          numberOfLines={1}
                        >
                          {fav.business.name}
                        </Text>
                        <Text
                          style={[
                            styles.branchName,
                            { color: colors.textPrimary },
                          ]}
                          numberOfLines={1}
                        >
                          {fav.branchName}
                        </Text>
                      </View>
                      <FavoriteHeartButton
                        favorited
                        tone="surface"
                        onPress={() => toggleFavorite(fav.branchId)}
                      />
                    </View>

                    <View style={styles.metaRow}>
                      <Location
                        size={14}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                      <Text
                        style={[
                          styles.metaText,
                          { color: colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {fav.addressLine}, {fav.district}, {fav.city}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.footerRow,
                        { borderTopColor: colors.separator },
                      ]}
                    >
                      {fav.reviewCount > 0 ? (
                        <View style={styles.ratingRow}>
                          <Star1 size={13} color="#F59E0B" variant="Bold" />
                          <Text
                            style={[
                              styles.ratingText,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {fav.ratingAvg.toFixed(1)} ({fav.reviewCount})
                          </Text>
                        </View>
                      ) : (
                        <Text
                          style={[
                            styles.metaText,
                            { color: colors.textMuted },
                          ]}
                        >
                          {isVi ? 'Chưa có đánh giá' : 'No reviews yet'}
                        </Text>
                      )}
                      <View style={styles.linkRow}>
                        <Text
                          style={[styles.linkText, { color: colors.brand }]}
                        >
                          {isVi ? 'Đặt lịch' : 'Book now'}
                        </Text>
                        <ArrowRight2
                          size={14}
                          color={colors.brand}
                          variant="Linear"
                        />
                      </View>
                    </View>
                  </Card>
                </AnimatedPressable>
              </FadeInView>
            ))
          )
        ) : waitlistQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : waitlistEntries.length === 0 ? (
          <Card>
            <EmptyState
              icon={
                <NotificationBing
                  size={26}
                  color={colors.brand}
                  variant="Bulk"
                />
              }
              title={
                isVi
                  ? 'Bạn chưa đăng ký danh sách chờ nào'
                  : 'No active waitlist alerts'
              }
              description={
                isVi
                  ? 'Khi khung giờ bạn muốn đã kín, hãy bấm "Nhận báo khi có slot trống" để Bookly tự nhắc ngay khi có khách hủy.'
                  : 'When a day is fully booked, join the waitlist to get notified automatically as soon as someone cancels.'
              }
            />
          </Card>
        ) : (
          waitlistEntries.map((entry, idx) => {
            const isNotified = entry.status === WaitlistStatus.NOTIFIED;
            return (
              <FadeInView key={entry.id} delay={Math.min(idx * 40, 160)}>
                <Card style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.titleCol}>
                      <Text
                        style={[styles.eyebrow, { color: colors.brand }]}
                        numberOfLines={1}
                      >
                        {entry.businessName}
                      </Text>
                      <Text
                        style={[
                          styles.branchName,
                          { color: colors.textPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {entry.branchName}
                      </Text>
                    </View>
                    <StatusBadge
                      label={
                        isNotified
                          ? isVi
                            ? 'Đã có slot trống!'
                            : 'Slot opened!'
                          : isVi
                            ? 'Đang chờ'
                            : 'Waiting'
                      }
                      color={isNotified ? colors.success : colors.warning}
                      backgroundColor={
                        isNotified
                          ? colors.successSurface
                          : colors.warningSurface
                      }
                    />
                  </View>

                  <View style={styles.metaRow}>
                    <Calendar
                      size={14}
                      color={colors.brand}
                      variant="Bulk"
                    />
                    <Text
                      style={[
                        styles.metaText,
                        { color: colors.textPrimary, fontWeight: '600' },
                      ]}
                    >
                      {isVi ? 'Ngày mong muốn:' : 'Preferred date:'}{' '}
                      {entry.preferredDate}
                      {entry.preferredStartTime
                        ? ` · ${entry.preferredStartTime}`
                        : ''}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Clock
                      size={14}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                    <Text
                      style={[styles.metaText, { color: colors.textSecondary }]}
                    >
                      {isVi ? 'Chuyên viên:' : 'Stylist:'}{' '}
                      {entry.staffName ??
                        (isVi ? 'Bất kỳ chuyên viên nào' : 'Any available')}
                    </Text>
                  </View>

                  <View style={styles.waitlistActions}>
                    <Button
                      variant={isNotified ? 'brand' : 'secondary'}
                      label={isVi ? 'Xem lịch trống' : 'Check slots'}
                      style={styles.flexBtn}
                      onPress={() =>
                        navigation.navigate('BranchDetail', {
                          branchId: entry.branchId,
                          branchName: entry.branchName,
                        })
                      }
                    />
                    <Button
                      variant="secondary"
                      label={isVi ? 'Hủy chờ' : 'Leave'}
                      leftIcon={
                        <Trash
                          size={15}
                          color={colors.danger}
                          variant="Linear"
                        />
                      }
                      disabled={cancelWaitlistMutation.isPending}
                      onPress={() => cancelWaitlistMutation.mutate(entry.id)}
                    />
                  </View>
                </Card>
              </FadeInView>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  segmentWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
  },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    paddingBottom: spacing.xl,
    gap: 12,
  },
  card: { gap: 10 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: { flex: 1, gap: 2 },
  eyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  branchName: {
    fontSize: 16,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontSize: 13.5,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  linkText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  waitlistActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
});
