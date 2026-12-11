import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Gift, TickCircle } from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { loyaltyApi } from '../../shared/api/loyaltyApi';
import { Alert } from '../../shared/components/AlertDialog';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { Text } from '../../shared/components/Text';
import {
  Button,
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  ScreenHeader,
} from '../../shared/components/ui';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, spacing } from '../../shared/theme/tokens';
import { formatIsoDateTime } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'LoyaltyCards'>;

export function LoyaltyCardsScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const loyaltyQuery = useQuery({
    queryKey: ['myLoyalty'],
    queryFn: () => loyaltyApi.listMyLoyalty(),
  });

  const redeemMutation = useMutation({
    mutationFn: (businessId: string) => loyaltyApi.redeemReward(businessId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['myLoyalty'] });
      Alert.alert(
        'Đổi ưu đãi thành công!',
        `Mã giảm 50.000đ của bạn là: ${res.code}\nHãy nhập mã này ở bước Xác nhận đặt lịch để áp dụng.`,
      );
    },
    onError: (err) => {
      Alert.alert('Chưa thể đổi ưu đãi', err.message);
    },
  });

  const accounts = useMemo(() => {
    const raw = loyaltyQuery.data ?? [];
    return [...raw].sort((a, b) => {
      if (a.canRedeemReward !== b.canRedeemReward) {
        return a.canRedeemReward ? -1 : 1;
      }
      return b.stampsCount - a.stampsCount;
    });
  }, [loyaltyQuery.data]);

  const totalPoints = accounts.reduce((sum, a) => sum + a.pointsBalance, 0);
  const readyCount = accounts.filter((a) => a.canRedeemReward).length;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title="Thẻ thành viên"
        subtitle="Tích đủ 5 tem đổi ngay voucher 50.000đ"
        onBack={() => navigation.goBack()}
      />

      {loyaltyQuery.isPending ? (
        <CardSkeletonList count={2} />
      ) : loyaltyQuery.isError ? (
        <View style={styles.errorCenter}>
          <ErrorBanner
            message={loyaltyQuery.error.message}
            onRetry={() => {
              void loyaltyQuery.refetch();
            }}
          />
        </View>
      ) : accounts.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<Gift size={26} color={colors.brand} variant="Bulk" />}
            title="Chưa có thẻ tích điểm"
            description="Hoàn tất lịch hẹn tại bất kỳ Barber Shop hoặc Hair Salon nào trên Bookly để tự động mở thẻ thành viên và tích tem đổi quà."
            actionLabel="Khám phá cửa hàng"
            onAction={() =>
              navigation.navigate('CustomerTabs', { screen: 'HomeTab' })
            }
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
              refreshing={manualRefreshing}
              onRefresh={() => {
                setManualRefreshing(true);
                void loyaltyQuery.refetch().finally(() => {
                  setManualRefreshing(false);
                });
              }}
            />
          }
        >
          {/* Compact Wallet KPI Summary */}
          <FadeInView delay={0}>
            <Card style={styles.summaryStrip}>
              <View style={styles.summaryCell}>
                <Text
                  style={[styles.summaryValue, { color: colors.textPrimary }]}
                >
                  {accounts.length}
                </Text>
                <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                  Thẻ thành viên
                </Text>
              </View>
              <View
                style={[
                  styles.summaryDivider,
                  { backgroundColor: colors.separator },
                ]}
              />
              <View style={styles.summaryCell}>
                <Text style={[styles.summaryValue, { color: colors.brand }]}>
                  {totalPoints}
                </Text>
                <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                  Điểm tích lũy
                </Text>
              </View>
              <View
                style={[
                  styles.summaryDivider,
                  { backgroundColor: colors.separator },
                ]}
              />
              <View style={styles.summaryCell}>
                <Text
                  style={[
                    styles.summaryValue,
                    {
                      color:
                        readyCount > 0 ? colors.success : colors.textPrimary,
                    },
                  ]}
                >
                  {readyCount}
                </Text>
                <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                  Quà sẵn sàng
                </Text>
              </View>
            </Card>
          </FadeInView>

          {/* Member Cards + Recent Stamp Activity */}
          {accounts.map((acc, cardIdx) => {
            const remaining = Math.max(0, acc.stampsTarget - acc.stampsCount);
            const progressRatio =
              acc.stampsTarget > 1
                ? Math.min(
                    1,
                    Math.max(0, acc.stampsCount - 1) / (acc.stampsTarget - 1),
                  )
                : acc.stampsCount > 0
                  ? 1
                  : 0;

            return (
              <FadeInView
                key={acc.id}
                delay={Math.min((cardIdx + 1) * 45, 160)}
                style={styles.cardGroup}
              >
                <View style={styles.memberCard}>
                  <View
                    pointerEvents="none"
                    style={styles.memberGlowTopRight}
                  />
                  <View
                    pointerEvents="none"
                    style={styles.memberGlowBottomLeft}
                  />

                  <View style={styles.memberHeader}>
                    <View style={styles.memberEmblem}>
                      <Gift size={18} color="#EE8B66" variant="Bulk" />
                    </View>
                    <View style={styles.memberTitleCol}>
                      <Text style={styles.memberEyebrow}>BOOKLY MEMBER</Text>
                      <Text style={styles.memberBizName} numberOfLines={1}>
                        {acc.businessName}
                      </Text>
                    </View>
                    <View style={styles.memberProgressPill}>
                      <Text style={styles.memberProgressText}>
                        {acc.stampsCount}/{acc.stampsTarget} tem
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stampRailWrap}>
                    <View style={styles.stampRailTrack}>
                      <View
                        style={[
                          styles.stampRailFill,
                          { width: `${Math.round(progressRatio * 100)}%` },
                        ]}
                      />
                    </View>
                    <View style={styles.stampsRow}>
                      {Array.from({ length: acc.stampsTarget }).map((_, idx) => {
                        const filled = idx < acc.stampsCount;
                        const isRewardSlot = idx === acc.stampsTarget - 1;
                        return (
                          <View
                            key={`${acc.id}-st-${idx}`}
                            style={[
                              styles.stampMedallion,
                              filled
                                ? styles.stampMedallionFilled
                                : isRewardSlot
                                  ? styles.stampMedallionReward
                                  : styles.stampMedallionEmpty,
                            ]}
                          >
                            {filled ? (
                              <TickCircle
                                size={18}
                                color="#FFFFFF"
                                variant="Bold"
                              />
                            ) : isRewardSlot ? (
                              <Gift size={17} color="#EE8B66" variant="Bold" />
                            ) : (
                              <Text style={styles.stampIndexText}>
                                {idx + 1}
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  <View style={styles.memberFooter}>
                    {acc.canRedeemReward ? (
                      <Button
                        variant="brand"
                        size="md"
                        label="Đổi 5 tem lấy Voucher 50.000đ"
                        loading={redeemMutation.isPending}
                        onPress={() => redeemMutation.mutate(acc.businessId)}
                        style={styles.memberRedeemBtn}
                      />
                    ) : (
                      <View style={styles.memberFooterRow}>
                        <Text style={styles.memberHintText}>
                          Còn{' '}
                          <Text style={styles.memberHintStrong}>
                            {remaining} lượt nữa
                          </Text>{' '}
                          nhận voucher 50.000đ
                        </Text>
                        <View style={styles.memberPointsPill}>
                          <Text style={styles.memberPointsText}>
                            {acc.pointsBalance} điểm
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                </View>

                {acc.recentTransactions.length > 0 ? (
                  <Card style={styles.txCard}>
                    <View style={styles.txHeaderRow}>
                      <Clock
                        size={13}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                      <Text
                        style={[styles.txHeaderText, { color: colors.textMuted }]}
                      >
                        Lịch sử tích tem gần đây
                      </Text>
                    </View>
                    {acc.recentTransactions.slice(0, 3).map((tx, txIdx) => {
                      const isLast =
                        txIdx ===
                        Math.min(acc.recentTransactions.length, 3) - 1;
                      const positive = tx.stampsDelta >= 0;
                      return (
                        <View
                          key={tx.id}
                          style={[
                            styles.txRow,
                            !isLast && {
                              borderBottomWidth: HAIRLINE,
                              borderBottomColor: colors.separator,
                            },
                          ]}
                        >
                          <View style={styles.txInfo}>
                            <Text
                              style={[
                                styles.txReason,
                                { color: colors.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {tx.reason}
                            </Text>
                            <Text
                              style={[
                                styles.txDate,
                                { color: colors.textMuted },
                              ]}
                            >
                              {formatIsoDateTime(tx.createdAt)}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.txDelta,
                              {
                                color: positive
                                  ? colors.success
                                  : colors.brand,
                              },
                            ]}
                          >
                            {positive ? `+${tx.stampsDelta}` : tx.stampsDelta}{' '}
                            tem
                          </Text>
                        </View>
                      );
                    })}
                  </Card>
                ) : null}
              </FadeInView>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  errorCenter: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    paddingBottom: spacing.xl,
    gap: 16,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  summaryDivider: {
    width: HAIRLINE,
    height: 28,
  },
  cardGroup: {
    gap: 8,
  },
  memberCard: {
    borderRadius: 22,
    padding: 18,
    backgroundColor: '#1B1715',
    borderWidth: 1,
    borderColor: 'rgba(220, 114, 78, 0.30)',
    overflow: 'hidden',
    gap: 18,
    position: 'relative',
  },
  memberGlowTopRight: {
    position: 'absolute',
    top: -54,
    right: -42,
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: 'rgba(214, 100, 57, 0.16)',
  },
  memberGlowBottomLeft: {
    position: 'absolute',
    bottom: -64,
    left: -48,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  memberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  memberEmblem: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(214, 100, 57, 0.20)',
    borderWidth: 1,
    borderColor: 'rgba(238, 139, 102, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberTitleCol: {
    flex: 1,
    gap: 1,
  },
  memberEyebrow: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#E89572',
  },
  memberBizName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  memberProgressPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  memberProgressText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F5F3F0',
    fontVariant: ['tabular-nums'],
  },
  stampRailWrap: {
    position: 'relative',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  stampRailTrack: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  stampRailFill: {
    height: 3,
    borderRadius: 2,
    backgroundColor: '#D66439',
  },
  stampsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stampMedallion: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampMedallionFilled: {
    backgroundColor: '#D66439',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  stampMedallionEmpty: {
    backgroundColor: '#25201D',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  stampMedallionReward: {
    backgroundColor: '#2A211C',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(238, 139, 102, 0.55)',
  },
  stampIndexText: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.48)',
    fontVariant: ['tabular-nums'],
  },
  memberFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingTop: 12,
  },
  memberFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  memberHintText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#B5ADA6',
  },
  memberHintStrong: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  memberPointsPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: 'rgba(214, 100, 57, 0.18)',
  },
  memberPointsText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#EE8B66',
    fontVariant: ['tabular-nums'],
  },
  memberRedeemBtn: {
    width: '100%',
  },
  txCard: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 6,
  },
  txHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  txHeaderText: {
    fontSize: 12,
    fontWeight: '600',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
  },
  txInfo: {
    flex: 1,
    gap: 2,
  },
  txReason: {
    fontSize: 13,
    fontWeight: '600',
  },
  txDate: {
    fontSize: 11.5,
  },
  txDelta: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
