import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Card as CardIcon,
  Danger,
  Location,
  LoginCurve,
  Note,
  TicketDiscount,
  TickCircle,
} from 'iconsax-react-nativejs';
import type { VoucherItem, VoucherValidationResult } from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { ApiClientError } from '../../shared/api/httpClient';
import { vouchersApi } from '../../shared/api/vouchersApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  Card,
  ErrorBanner,
  InputField,
  PriceDisplay,
  ScreenHeader,
  SectionLabel,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { HAIRLINE, spacing } from '../../shared/theme/tokens';
import { formatDuration, formatVnd } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingConfirm'>;

function formatVoucherStub(voucher: VoucherItem): {
  headline: string;
  caption: string;
} {
  if (voucher.discountType === 'PERCENTAGE') {
    return {
      headline: `-${voucher.discountValue}%`,
      caption: voucher.maxDiscountAmount
        ? `Tối đa ${Math.round(voucher.maxDiscountAmount / 1000)}K`
        : 'Giảm giá',
    };
  }
  const amount = voucher.discountValue;
  const short =
    amount >= 1000 && amount % 1000 === 0
      ? `-${amount / 1000}K`
      : `-${formatVnd(amount)}`;
  return {
    headline: short,
    caption: 'Giảm trực tiếp',
  };
}

export function BookingConfirmScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const authStatus = useAuthStore((s) => s.status);
  const branch = useBookingDraftStore((s) => s.branch);
  const selectedServices = useBookingDraftStore((s) => s.selectedServices);
  const selectedStaff = useBookingDraftStore((s) => s.selectedStaff);
  const selectedDate = useBookingDraftStore((s) => s.selectedDate);
  const selectedSlot = useBookingDraftStore((s) => s.selectedSlot);
  const idempotencyKey = useBookingDraftStore((s) => s.idempotencyKey);
  const clearSlotSelection = useBookingDraftStore((s) => s.clearSlotSelection);
  const resetDraft = useBookingDraftStore((s) => s.resetDraft);

  const [customerNote, setCustomerNote] = useState('');
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] =
    useState<VoucherValidationResult | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);

  const estimatedTotal =
    selectedStaff?.estimatedTotalPriceAmount ??
    selectedServices.reduce((sum, s) => sum + s.effectivePriceAmount, 0);

  const branchVouchersQuery = useQuery({
    queryKey: ['branchVouchers', branch?.id],
    queryFn: () => vouchersApi.listBranchVouchers(branch!.id),
    enabled: Boolean(branch?.id),
  });

  const validateVoucherMutation = useMutation({
    mutationFn: (code: string) =>
      vouchersApi.validateVoucher({
        branchId: branch!.id,
        code,
        subtotalAmount: estimatedTotal,
      }),
    onSuccess: (res) => {
      setAppliedVoucher(res);
      setVoucherInput(res.voucher.code);
      setVoucherError(null);
    },
    onError: (err) => {
      setAppliedVoucher(null);
      setVoucherError(err.message);
    },
  });

  const createBookingMutation = useMutation({
    mutationFn: () =>
      bookingsApi.createBooking(
        {
          branchId: branch!.id,
          serviceIds: selectedServices.map((s) => s.id),
          staffId: selectedStaff?.id ?? null,
          startAt: selectedSlot!.startAt,
          ...(customerNote.trim() ? { customerNote: customerNote.trim() } : {}),
          ...(appliedVoucher
            ? { voucherCode: appliedVoucher.voucher.code }
            : {}),
        },
        idempotencyKey,
      ),
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      void queryClient.invalidateQueries({ queryKey: ['availability'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      resetDraft();
      navigation.replace('BookingSuccess', { booking });
    },
    onError: (error) => {
      if (
        error instanceof ApiClientError &&
        (error.statusCode === 409 || error.code === 'BOOKING_SLOT_UNAVAILABLE')
      ) {
        void queryClient.invalidateQueries({ queryKey: ['availability'] });
        clearSlotSelection();
        Alert.alert(
          'Khung giờ vừa có người đặt',
          error.message,
          [
            {
              text: 'Chọn lại giờ khác',
              onPress: () => navigation.goBack(),
            },
          ],
          { cancelable: false },
        );
      }
    },
  });

  if (!branch || !selectedSlot || selectedServices.length === 0) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <ScreenHeader
          title="Xác nhận đặt lịch"
          onBack={() => navigation.goBack()}
        />
        <View style={styles.padded}>
          <ErrorBanner message="Thông tin đặt lịch chưa đầy đủ. Vui lòng chọn lại." />
        </View>
      </SafeAreaView>
    );
  }

  const estimatedDuration =
    selectedStaff?.estimatedTotalDurationMinutes ??
    selectedServices.reduce((sum, s) => sum + s.effectiveDurationMinutes, 0);
  const discountAmount = appliedVoucher?.discountAmount ?? 0;
  const finalTotal = Math.max(0, estimatedTotal - discountAmount);

  const nonConflictError =
    createBookingMutation.error &&
    !(
      createBookingMutation.error instanceof ApiClientError &&
      createBookingMutation.error.statusCode === 409
    )
      ? createBookingMutation.error.message
      : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t.bookingFlow.confirmTitle}
        subtitle={t.bookingFlow.confirmSub}
        onBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {nonConflictError ? <ErrorBanner message={nonConflictError} /> : null}

          <SectionLabel title={t.bookingFlow.shopAndTime} />
          <FadeInView delay={0}>
            <Card style={styles.card}>
              <Text style={styles.boldText}>{branch.businessName}</Text>
              <View style={styles.addrRow}>
                <Location size={14} color={colors.textMuted} variant="Linear" />
                <Text style={styles.subText}>
                  {branch.name} — {branch.addressLine}, {branch.district}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.infoRow}>
                <Text style={styles.label}>Ngày hẹn</Text>
                <Text style={styles.value}>{selectedDate}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Khung giờ</Text>
                <Text style={styles.value}>
                  {selectedSlot.localStartTime} – {selectedSlot.localEndTime}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Chuyên viên</Text>
                <Text style={styles.value}>
                  {selectedStaff ? selectedStaff.displayName : 'Hệ thống tự chọn'}
                </Text>
              </View>
            </Card>
          </FadeInView>

          <SectionLabel title={t.bookingFlow.selectedServices} />
          <FadeInView delay={45}>
            <Card style={styles.card}>
              {selectedServices.map((svc) => (
                <View key={svc.id} style={styles.infoRow}>
                  <Text style={styles.serviceName}>
                    {svc.name} ({formatDuration(svc.effectiveDurationMinutes)})
                  </Text>
                  <PriceDisplay amount={svc.effectivePriceAmount} />
                </View>
              ))}
              <View style={styles.divider} />
              {appliedVoucher ? (
                <>
                  <View style={styles.infoRow}>
                    <Text style={styles.label}>Tạm tính</Text>
                    <Text style={styles.value}>{formatVnd(estimatedTotal)}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.discountLabel}>
                      Ưu đãi ({appliedVoucher.voucher.code})
                    </Text>
                    <Text style={styles.discountValue}>
                      -{formatVnd(discountAmount)}
                    </Text>
                  </View>
                </>
              ) : null}
              <View style={styles.infoRow}>
                <Text style={styles.totalLabel}>
                  Tổng thanh toán ({formatDuration(estimatedDuration)})
                </Text>
                <Text style={styles.totalValue}>{formatVnd(finalTotal)}</Text>
              </View>
              <View style={styles.paymentRow}>
                <CardIcon size={14} color={colors.textMuted} variant="Linear" />
                <Text style={styles.paymentHint}>
                  Thanh toán trực tiếp tại cửa hàng sau khi sử dụng dịch vụ.
                </Text>
              </View>
            </Card>
          </FadeInView>

          <SectionLabel
            title={t.bookingFlow.voucherSection}
            trailing={
              (branchVouchersQuery.data ?? []).length > 0
                ? `${(branchVouchersQuery.data ?? []).length} ưu đãi`
                : undefined
            }
          />
          <FadeInView delay={70}>
            <Card style={styles.voucherCard}>
              {appliedVoucher ? (
                <View style={styles.appliedBanner}>
                  <View style={styles.appliedIconCircle}>
                    <TickCircle
                      size={20}
                      color={colors.success}
                      variant="Bold"
                    />
                  </View>
                  <View style={styles.appliedTextCol}>
                    <View style={styles.appliedTitleRow}>
                      <Text style={styles.appliedCode}>
                        {appliedVoucher.voucher.code}
                      </Text>
                      <View style={styles.appliedSavingPill}>
                        <Text style={styles.appliedSavingText}>
                          -{formatVnd(discountAmount)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.appliedDesc} numberOfLines={1}>
                      {appliedVoucher.voucher.title}
                    </Text>
                  </View>
                  <AnimatedPressable
                    onPress={() => {
                      setAppliedVoucher(null);
                      setVoucherInput('');
                      setVoucherError(null);
                    }}
                    style={styles.removeVoucherPill}
                    accessibilityRole="button"
                    accessibilityLabel="Gỡ mã giảm giá"
                  >
                    <Text style={styles.removeVoucherText}>Gỡ</Text>
                  </AnimatedPressable>
                </View>
              ) : (
                <View style={styles.promoInputShell}>
                  <TicketDiscount
                    size={18}
                    color={colors.textMuted}
                    variant="Linear"
                  />
                  <TextInput
                    style={styles.promoInput}
                    value={voucherInput}
                    onChangeText={(txt) => {
                      setVoucherInput(txt.toUpperCase());
                      if (voucherError) setVoucherError(null);
                    }}
                    placeholder="Nhập mã khuyến mãi..."
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={() => {
                      if (voucherInput.trim().length >= 3) {
                        validateVoucherMutation.mutate(voucherInput.trim());
                      }
                    }}
                  />
                  <AnimatedPressable
                    disabled={
                      voucherInput.trim().length < 3 ||
                      validateVoucherMutation.isPending
                    }
                    onPress={() =>
                      validateVoucherMutation.mutate(voucherInput.trim())
                    }
                    style={[
                      styles.promoApplyBtn,
                      voucherInput.trim().length >= 3
                        ? styles.promoApplyBtnReady
                        : styles.promoApplyBtnIdle,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Áp dụng mã khuyến mãi"
                  >
                    {validateVoucherMutation.isPending ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.primaryForeground}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.promoApplyText,
                          voucherInput.trim().length >= 3
                            ? styles.promoApplyTextReady
                            : styles.promoApplyTextIdle,
                        ]}
                      >
                        Áp dụng
                      </Text>
                    )}
                  </AnimatedPressable>
                </View>
              )}

              {voucherError ? (
                <View style={styles.voucherErrorBox}>
                  <Danger size={15} color={colors.danger} variant="Bold" />
                  <Text style={styles.voucherErrorText}>{voucherError}</Text>
                </View>
              ) : null}

              {(branchVouchersQuery.data ?? []).length > 0 ? (
                <View style={styles.ticketListSection}>
                  <Text style={styles.ticketSectionHeading}>
                    Ưu đãi của cửa hàng
                  </Text>
                  <View style={styles.ticketList}>
                    {(branchVouchersQuery.data ?? []).map((v) => {
                      const isSelected = appliedVoucher?.voucher.code === v.code;
                      const isEligible = estimatedTotal >= v.minOrderAmount;
                      const stub = formatVoucherStub(v);
                      const shortfall = Math.max(
                        0,
                        v.minOrderAmount - estimatedTotal,
                      );

                      return (
                        <AnimatedPressable
                          key={v.id}
                          scaleTo={0.985}
                          disabled={!isEligible && !isSelected}
                          onPress={() => {
                            if (isSelected) {
                              setAppliedVoucher(null);
                              setVoucherInput('');
                              setVoucherError(null);
                            } else {
                              validateVoucherMutation.mutate(v.code);
                            }
                          }}
                          style={[
                            styles.ticketCard,
                            isSelected && styles.ticketCardSelected,
                            !isEligible && !isSelected && styles.ticketCardMuted,
                          ]}
                        >
                          <View
                            style={[
                              styles.ticketStub,
                              isSelected && styles.ticketStubSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.ticketStubValue,
                                isSelected && styles.ticketStubValueSelected,
                              ]}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                            >
                              {stub.headline}
                            </Text>
                            <Text
                              style={[
                                styles.ticketStubCaption,
                                isSelected && styles.ticketStubCaptionSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {stub.caption}
                            </Text>
                          </View>

                          <View style={styles.ticketBody}>
                            <Text style={styles.ticketCode} numberOfLines={1}>
                              {v.code}
                            </Text>
                            <Text style={styles.ticketTitle} numberOfLines={1}>
                              {v.title}
                            </Text>
                            {v.minOrderAmount > 0 ? (
                              <Text
                                style={[
                                  styles.ticketCondition,
                                  !isEligible && styles.ticketConditionWarn,
                                ]}
                                numberOfLines={1}
                              >
                                {isEligible
                                  ? `Đơn từ ${formatVnd(v.minOrderAmount)}`
                                  : `Thiếu ${formatVnd(shortfall)} để dùng`}
                              </Text>
                            ) : null}
                          </View>

                          <View style={styles.ticketActionWrap}>
                            {isSelected ? (
                              <View style={styles.ticketSelectedPill}>
                                <TickCircle
                                  size={14}
                                  color={colors.success}
                                  variant="Bold"
                                />
                                <Text style={styles.ticketSelectedText}>
                                  Đã chọn
                                </Text>
                              </View>
                            ) : isEligible ? (
                              <View style={styles.ticketUsePill}>
                                <Text style={styles.ticketUseText}>Dùng</Text>
                              </View>
                            ) : (
                              <Text style={styles.ticketDisabledText}>
                                Chưa đủ
                              </Text>
                            )}
                          </View>
                        </AnimatedPressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </Card>
          </FadeInView>

          <SectionLabel title={t.bookingFlow.noteSection} />
          <FadeInView delay={90}>
            <Card style={styles.card}>
              <InputField
                label="Lời nhắn cho chuyên viên (tùy chọn)"
                leftIcon={
                  <Note size={17} color={colors.textMuted} variant="Linear" />
                }
                value={customerNote}
                onChangeText={setCustomerNote}
                placeholder="VD: Cắt ngắn 2 bên, giữ mái dài..."
                multiline
                numberOfLines={3}
              />
            </Card>
          </FadeInView>
        </ScrollView>

        <StickyFooterBar>
          {authStatus !== 'authenticated' ? (
            <Button
              variant="brand"
              label={t.bookingFlow.loginToBook}
              leftIcon={
                <LoginCurve size={18} color={colors.white} variant="Linear" />
              }
              onPress={() =>
                navigation.navigate('Login', { returnToBookingConfirm: true })
              }
            />
          ) : (
            <Button
              variant="brand"
              label={t.bookingFlow.confirmBookNow}
              leftIcon={
                <TickCircle size={18} color={colors.white} variant="Bold" />
              }
              loading={createBookingMutation.isPending}
              onPress={() => createBookingMutation.mutate()}
            />
          )}
        </StickyFooterBar>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColorPalette, isDark: boolean) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  padded: { padding: spacing.md },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  card: { gap: 10 },
  voucherCard: { gap: 12 },
  boldText: { fontSize: 16.5, fontWeight: '700', color: colors.textPrimary },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  subText: { flex: 1, fontSize: 13.5, color: colors.textSecondary },
  divider: { height: HAIRLINE, backgroundColor: colors.separator, marginVertical: 2 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: { fontSize: 14, color: colors.textSecondary },
  value: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  serviceName: { flex: 1, fontSize: 14.5, color: colors.textPrimary },
  totalLabel: { fontSize: 14.5, fontWeight: '700', color: colors.textPrimary },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  paymentHint: { fontSize: 12.5, color: colors.textMuted, flex: 1 },
  discountLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.success,
  },
  discountValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.success,
    fontVariant: ['tabular-nums'],
  },
  promoInputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.inputBg,
    paddingLeft: 14,
    paddingRight: 5,
  },
  promoInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  promoApplyBtn: {
    height: 38,
    minWidth: 78,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoApplyBtnReady: {
    backgroundColor: colors.primary,
  },
  promoApplyBtnIdle: {
    backgroundColor: isDark ? '#2E2B27' : '#E2DFD9',
  },
  promoApplyText: {
    fontSize: 13,
    fontWeight: '700',
  },
  promoApplyTextReady: {
    color: colors.primaryForeground,
  },
  promoApplyTextIdle: {
    color: colors.textMuted,
  },
  appliedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.successSurface,
    borderWidth: 1,
    borderColor: isDark
      ? 'rgba(52, 211, 153, 0.28)'
      : 'rgba(21, 128, 61, 0.18)',
  },
  appliedIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appliedTextCol: {
    flex: 1,
    gap: 2,
  },
  appliedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appliedCode: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 0.2,
  },
  appliedSavingPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  appliedSavingText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.success,
    fontVariant: ['tabular-nums'],
  },
  appliedDesc: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  removeVoucherPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  removeVoucherText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  voucherErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.dangerSurface,
  },
  voucherErrorText: {
    flex: 1,
    fontSize: 12.5,
    color: colors.danger,
    fontWeight: '600',
  },
  ticketListSection: {
    gap: 8,
  },
  ticketSectionHeading: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    letterSpacing: 0.1,
  },
  ticketList: {
    gap: 8,
  },
  ticketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    minHeight: 72,
  },
  ticketCardSelected: {
    borderColor: colors.brand,
    borderWidth: 1.5,
    backgroundColor: isDark ? 'rgba(214, 100, 57, 0.08)' : '#FFFBF9',
  },
  ticketCardMuted: {
    opacity: 0.58,
  },
  ticketStub: {
    width: 82,
    alignSelf: 'stretch',
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRightWidth: 1,
    borderRightColor: isDark
      ? 'rgba(214, 100, 57, 0.25)'
      : 'rgba(196, 85, 45, 0.16)',
    borderStyle: 'dashed',
    gap: 2,
  },
  ticketStubSelected: {
    backgroundColor: colors.brand,
    borderRightColor: 'transparent',
  },
  ticketStubValue: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  ticketStubValueSelected: {
    color: colors.white,
  },
  ticketStubCaption: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  ticketStubCaptionSelected: {
    color: 'rgba(255, 255, 255, 0.86)',
  },
  ticketBody: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 11,
    gap: 2,
  },
  ticketCode: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 0.2,
  },
  ticketTitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  ticketCondition: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  ticketConditionWarn: {
    color: colors.warning,
    fontWeight: '600',
  },
  ticketActionWrap: {
    paddingRight: 11,
  },
  ticketUsePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brandSurface,
  },
  ticketUseText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand,
  },
  ticketSelectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.successSurface,
  },
  ticketSelectedText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.success,
  },
  ticketDisabledText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
});
