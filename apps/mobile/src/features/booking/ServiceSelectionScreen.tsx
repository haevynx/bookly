import React, { useMemo } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  Add,
  ArrowRight,
  Clock,
  Scissor,
  TickCircle,
} from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicBranchServiceItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  BookingStepProgress,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  Card,
  CardSkeletonList,
  EmptyState,
  ErrorBanner,
  PriceDisplay,
  ScreenHeader,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import {
  MAX_BOOKING_SERVICES,
  useBookingDraftStore,
} from '../../shared/store/useBookingDraftStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { HAIRLINE, spacing } from '../../shared/theme/tokens';
import { formatDuration, formatVnd } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'ServiceSelection'>;

export function ServiceSelectionScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { branchId } = route.params;
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const branch = useBookingDraftStore((s) => s.branch);
  const selectedServices = useBookingDraftStore((s) => s.selectedServices);
  const toggleService = useBookingDraftStore((s) => s.toggleService);

  const servicesQuery = useQuery({
    queryKey: ['branchServices', branchId],
    queryFn: () => businessesApi.listBranchServices(branchId),
  });

  const totalPrice = selectedServices.reduce(
    (sum, s) => sum + s.effectivePriceAmount,
    0,
  );
  const totalDuration = selectedServices.reduce(
    (sum, s) => sum + s.effectiveDurationMinutes,
    0,
  );

  const renderItem = ({
    item,
    index,
  }: {
    item: PublicBranchServiceItem;
    index: number;
  }) => {
    const isSelected = selectedServices.some((s) => s.id === item.id);
    const limitReached =
      !isSelected && selectedServices.length >= MAX_BOOKING_SERVICES;

    return (
      <FadeInView delay={Math.min(index * 35, 160)}>
        <AnimatedPressable
          onPress={() => toggleService(item)}
          disabled={limitReached}
          style={limitReached ? styles.dimmed : undefined}
          accessibilityRole="checkbox"
          accessibilityLabel={`${item.name}, ${formatVnd(item.effectivePriceAmount)}`}
          accessibilityState={{ checked: isSelected, disabled: limitReached }}
        >
          <Card selected={isSelected} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.info}>
                {item.category ? (
                  <Text style={styles.category}>{item.category.name}</Text>
                ) : null}
                <Text style={styles.name}>{item.name}</Text>
                {item.description ? (
                  <Text style={styles.desc} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
                <View style={styles.durationRow}>
                  <Clock size={13} color={colors.textMuted} variant="Linear" />
                  <Text style={styles.duration}>
                    {formatDuration(item.effectiveDurationMinutes)}
                  </Text>
                </View>
              </View>

              <View style={styles.rightCol}>
                <PriceDisplay
                  amount={item.effectivePriceAmount}
                  accent={isSelected}
                />
                {isSelected ? (
                  <TickCircle size={30} color={colors.brand} variant="Bold" />
                ) : (
                  <View style={styles.addCircle}>
                    <Add
                      size={16}
                      color={colors.textPrimary}
                      variant="Linear"
                    />
                  </View>
                )}
              </View>
            </View>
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
      <ScreenHeader
        title={t.bookingFlow.selectServicesTitle}
        subtitle={t.bookingFlow.selectServicesSub(
          branch?.name,
          MAX_BOOKING_SERVICES,
        )}
        onBack={() => navigation.goBack()}
      />
      <BookingStepProgress currentStep={1} />

      <View style={styles.body}>
        {servicesQuery.isLoading ? (
          <CardSkeletonList count={4} />
        ) : servicesQuery.isError ? (
          <View style={styles.padded}>
            <ErrorBanner
              message={servicesQuery.error.message}
              onRetry={() => {
                void servicesQuery.refetch();
              }}
            />
          </View>
        ) : (
          <FlatList
            data={servicesQuery.data ?? []}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                tintColor={colors.brand}
                colors={[colors.brand]}
                progressBackgroundColor={colors.surface}
                refreshing={servicesQuery.isRefetching}
                onRefresh={() => {
                  void servicesQuery.refetch();
                }}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon={<Scissor size={26} color={colors.brand} variant="Bulk" />}
                title="Chi nhánh chưa mở bán dịch vụ nào"
              />
            }
          />
        )}
      </View>

      <StickyFooterBar>
        <View style={styles.footerSummary}>
          <Text style={styles.footerCount}>
            {t.bookingFlow.servicesCount(selectedServices.length)} ·{' '}
            {formatDuration(totalDuration)}
          </Text>
          <Text style={styles.footerTotal}>{formatVnd(totalPrice)}</Text>
        </View>
        <Button
          variant="brand"
          label={t.bookingFlow.continueStaff}
          rightIcon={
            <ArrowRight
              size={17}
              color={
                selectedServices.length === 0 ? colors.textMuted : colors.white
              }
              variant="Linear"
            />
          }
          disabled={selectedServices.length === 0}
          onPress={() => navigation.navigate('StaffSelection')}
        />
      </StickyFooterBar>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColorPalette) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  padded: { padding: spacing.md },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    gap: 12,
    paddingBottom: spacing.xl,
  },
  dimmed: { opacity: 0.45 },
  card: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  info: { flex: 1, gap: 3 },
  category: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.brand,
    textTransform: 'uppercase',
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  desc: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  duration: { fontSize: 12.5, color: colors.textMuted, fontWeight: '500' },
  rightCol: { alignItems: 'flex-end', gap: 10 },
  addCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceMuted,
    borderWidth: HAIRLINE,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerCount: {
    fontSize: 13.5,
    color: colors.textSecondary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  footerTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
});
