import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowRight2,
  MagicStar,
  People,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { businessesApi } from '../../shared/api/businessesApi';
import type { PublicStaffItem } from '../../shared/api/types';
import {
  AnimatedPressable,
  BookingStepProgress,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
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
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import { colors, radii, spacing } from '../../shared/theme/tokens';
import { formatDuration } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'StaffSelection'>;

export function StaffSelectionScreen({ navigation }: Props): React.JSX.Element {
  const branch = useBookingDraftStore((s) => s.branch);
  const selectedServices = useBookingDraftStore((s) => s.selectedServices);
  const selectedStaff = useBookingDraftStore((s) => s.selectedStaff);
  const setSelectedStaff = useBookingDraftStore((s) => s.setSelectedStaff);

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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Chọn chuyên viên"
        subtitle="Chuyên viên thực hiện được toàn bộ dịch vụ bạn chọn"
        onBack={() => navigation.goBack()}
      />
      <BookingStepProgress currentStep={2} />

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
        <EmptyState
          icon={<People size={26} color={colors.brand} variant="Bulk" />}
          title="Chưa có chuyên viên phù hợp"
          description="Hiện chưa có nhân viên phụ trách đủ combo này. Hãy thử chọn ít dịch vụ hơn."
          actionLabel="Chọn lại dịch vụ"
          onAction={() => navigation.goBack()}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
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
                      <Text style={styles.staffName}>Bất kỳ chuyên viên nào</Text>
                      <StatusBadge
                        label="Khuyên dùng"
                        color={colors.secondary}
                        backgroundColor={colors.secondarySurface}
                      />
                    </View>
                    <Text style={styles.staffDesc}>
                      Tự động chọn thợ trống lịch sớm nhất với nhiều khung giờ
                      nhất.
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
              <FadeInView key={staff.id} delay={Math.min((idx + 1) * 40, 180)}>
                <AnimatedPressable
                  onPress={() => handleSelectAndContinue(staff)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Card selected={isSelected} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <Avatar name={staff.displayName} size={48} />
                      <View style={styles.flex}>
                        <Text style={styles.staffName}>{staff.displayName}</Text>
                        {staff.title ? (
                          <Text style={styles.staffTitle}>{staff.title}</Text>
                        ) : null}
                      </View>
                      {staff.estimatedTotalPriceAmount !== undefined ? (
                        <View style={styles.priceBox}>
                          <PriceDisplay
                            amount={staff.estimatedTotalPriceAmount}
                            accent
                          />
                          {staff.estimatedTotalDurationMinutes !== undefined ? (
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
                  </Card>
                </AnimatedPressable>
              </FadeInView>
            );
          })}
        </ScrollView>
      )}

      <StickyFooterBar>
        <Button
          variant="brand"
          label="Tiếp tục: Chọn ngày & giờ"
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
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
  staffDesc: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
  priceBox: { alignItems: 'flex-end', gap: 2 },
  durationText: { fontSize: 12, color: colors.textMuted },
});
