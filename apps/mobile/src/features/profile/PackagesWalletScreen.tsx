import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { CustomerPackageStatus } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { packagesApi } from '../../shared/api/packagesApi';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { Gift, InfoCircle } from '../../shared/components/Icons';
import { Text } from '../../shared/components/Text';
import {
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  ScreenHeader,
  StatusBadge,
} from '../../shared/components/ui';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, spacing } from '../../shared/theme/tokens';
import { formatVnd } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'PackagesWallet'>;

export function PackagesWalletScreen({ navigation }: Props): React.JSX.Element {
  const { colors, isDark } = useTheme();

  const query = useQuery({
    queryKey: ['myPackages'],
    queryFn: () => packagesApi.listMyPackages(),
  });

  const packages = query.data ?? [];
  const activeCount = packages.filter((p) => p.isUsable).length;
  const totalRemaining = packages
    .filter((p) => p.isUsable)
    .reduce((sum, p) => sum + p.remainingSessions, 0);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title="Gói liệu trình & Thẻ buổi"
        subtitle="Theo dõi số buổi còn lại và dùng trực tiếp lúc đặt lịch"
        onBack={() => navigation.goBack()}
      />

      {query.isLoading ? (
        <View style={styles.padded}>
          <CardSkeletonList count={2} />
        </View>
      ) : query.isError ? (
        <View style={styles.padded}>
          <ErrorBanner
            message={query.error.message}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </View>
      ) : packages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<Gift size={28} color={colors.brand} variant="Bulk" />}
            title="Chưa có gói dịch vụ nào"
            description="Khám phá các gói combo 5–10 buổi tiết kiệm ngay trên trang chi tiết chi nhánh để đăng ký và dùng dần."
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              refreshing={query.isRefetching}
              onRefresh={() => {
                void query.refetch();
              }}
            />
          }
        >
          {/* KPI Summary Strip */}
          <FadeInView delay={0}>
            <View style={styles.kpiRow}>
              <Card style={styles.kpiCard}>
                <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
                  {activeCount}
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                  Gói đang hoạt động
                </Text>
              </Card>
              <Card style={styles.kpiCard}>
                <Text style={[styles.kpiValue, { color: colors.brand }]}>
                  {totalRemaining}
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                  Tổng buổi còn lại
                </Text>
              </Card>
            </View>
          </FadeInView>

          <View
            style={[
              styles.hintBar,
              {
                backgroundColor: colors.brandSurface,
                borderColor: `${colors.brand}33`,
              },
            ]}
          >
            <InfoCircle size={16} color={colors.brand} variant="Bold" />
            <Text style={[styles.hintText, { color: colors.textPrimary }]}>
              Khi đặt lịch tại cửa hàng tương ứng, chọn gói ở bước Xác nhận để
              trừ 1 buổi (0đ thanh toán thêm).
            </Text>
          </View>

          {packages.map((pkg, idx) => {
            const pct = Math.round(
              (pkg.usedSessions / Math.max(1, pkg.totalSessions)) * 100,
            );
            const badge =
              pkg.status === CustomerPackageStatus.ACTIVE && pkg.isUsable
                ? {
                    label: `Còn ${pkg.remainingSessions} buổi`,
                    color: colors.success,
                    backgroundColor: colors.successSurface,
                  }
                : pkg.status === CustomerPackageStatus.EXHAUSTED
                  ? {
                      label: 'Đã dùng hết',
                      color: colors.textSecondary,
                      backgroundColor: colors.surfaceMuted,
                    }
                  : {
                      label: 'Hết hạn',
                      color: colors.danger,
                      backgroundColor: colors.dangerSurface,
                    };

            return (
              <FadeInView key={pkg.id} delay={Math.min((idx + 1) * 50, 180)}>
                <View
                  style={[
                    styles.passCard,
                    {
                      backgroundColor: isDark ? '#1B1815' : colors.surface,
                      borderColor: pkg.isUsable
                        ? `${colors.brand}55`
                        : colors.border,
                    },
                  ]}
                >
                  <View style={styles.passTop}>
                    <View style={styles.passTitleCol}>
                      <Text
                        style={[styles.passEyebrow, { color: colors.brand }]}
                        numberOfLines={1}
                      >
                        {pkg.businessName.toUpperCase()}
                      </Text>
                      <Text
                        style={[styles.passTitle, { color: colors.textPrimary }]}
                      >
                        {pkg.packageName}
                      </Text>
                    </View>
                    <StatusBadge {...badge} />
                  </View>

                  {/* Progress Track */}
                  <View style={styles.progressBlock}>
                    <View style={styles.progressHead}>
                      <Text
                        style={[
                          styles.progressText,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Đã dùng {pkg.usedSessions}/{pkg.totalSessions} buổi
                      </Text>
                      <Text
                        style={[styles.progressPct, { color: colors.brand }]}
                      >
                        {pct}%
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.track,
                        { backgroundColor: colors.surfaceMuted },
                      ]}
                    >
                      <View
                        style={[
                          styles.fill,
                          {
                            backgroundColor: pkg.isUsable
                              ? colors.brand
                              : colors.textMuted,
                            width: `${pct}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View
                    style={[
                      styles.passFooter,
                      { borderTopColor: colors.separator },
                    ]}
                  >
                    <Text
                      style={[styles.footerMeta, { color: colors.textMuted }]}
                    >
                      Giá gói: {formatVnd(pkg.pricePaidAmount)}
                    </Text>
                    <Text
                      style={[styles.footerMeta, { color: colors.textMuted }]}
                    >
                      HSD:{' '}
                      {new Date(pkg.expiresAt).toLocaleDateString('vi-VN')}
                    </Text>
                  </View>
                </View>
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
  padded: { padding: spacing.md },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  container: {
    padding: spacing.md,
    gap: 14,
    paddingBottom: spacing.xl,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 14,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: HAIRLINE,
  },
  hintText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  passCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    gap: 14,
  },
  passTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  passTitleCol: {
    flex: 1,
    gap: 3,
  },
  passEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  passTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  progressBlock: {
    gap: 6,
  },
  progressHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  progressPct: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.full,
  },
  passFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
  },
  footerMeta: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
