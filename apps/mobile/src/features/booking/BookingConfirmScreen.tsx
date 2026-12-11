import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Alert } from '../../shared/components/AlertDialog';
import { Text, TextInput } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Card as CardIcon,
  Danger,
  Gift,
  Location,
  LoginCurve,
  Magicpen,
  Note,
  People,
  ShieldTick,
  TicketDiscount,
  TickCircle,
} from '../../shared/components/Icons';
import type {
  CustomerPackageItem,
  VoucherItem,
  VoucherValidationResult,
} from '@bookly/shared-types';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { ApiClientError } from '../../shared/api/httpClient';
import { packagesApi } from '../../shared/api/packagesApi';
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
  ToggleSwitch,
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
  const currentUser = useAuthStore((s) => s.user);
  const branch = useBookingDraftStore((s) => s.branch);
  const selectedServices = useBookingDraftStore((s) => s.selectedServices);
  const selectedStaff = useBookingDraftStore((s) => s.selectedStaff);
  const selectedDate = useBookingDraftStore((s) => s.selectedDate);
  const selectedSlot = useBookingDraftStore((s) => s.selectedSlot);
  const idempotencyKey = useBookingDraftStore((s) => s.idempotencyKey);
  const clearSlotSelection = useBookingDraftStore((s) => s.clearSlotSelection);
  const resetDraft = useBookingDraftStore((s) => s.resetDraft);

  const [customerNote, setCustomerNote] = useState('');
  const [bookingForSomeoneElse, setBookingForSomeoneElse] = useState(false);
  const [bookedForName, setBookedForName] = useState('');
  const [bookedForPhone, setBookedForPhone] = useState('');
  const [selectedPackage, setSelectedPackage] =
    useState<CustomerPackageItem | null>(null);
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

  const usablePackagesQuery = useQuery({
    queryKey: ['myPackages', branch?.businessId, 'usable'],
    queryFn: () =>
      packagesApi.listMyPackages({
        businessId: branch!.businessId,
        usableOnly: true,
      }),
    enabled: Boolean(authStatus === 'authenticated' && branch?.businessId),
  });

  const styleProfileText = useMemo(() => {
    const parts = [
      currentUser?.hairType ? `Chất tóc: ${currentUser.hairType}` : null,
      currentUser?.styleNote ? currentUser.styleNote : null,
      currentUser?.allergyNote ? `Lưu ý: ${currentUser.allergyNote}` : null,
    ].filter(Boolean);
    return parts.join(' · ');
  }, [currentUser?.allergyNote, currentUser?.hairType, currentUser?.styleNote]);

  const validateVoucherMutation = useMutation({
    mutationFn: (code: string) =>
      vouchersApi.validateVoucher({
        branchId: branch!.id,
        code,
        subtotalAmount: estimatedTotal,
      }),
    onSuccess: (res) => {
      setSelectedPackage(null);
      setAppliedVoucher(res);
      setVoucherInput('');
      setVoucherError(null);
    },
    onError: (err) => {
      setAppliedVoucher(null);
      setVoucherError(err.message);
    },
  });

  const createBookingMutation = useMutation({
    mutationFn: () => {
      if (bookingForSomeoneElse && bookedForName.trim().length < 2) {
        throw new Error('Vui lòng nhập họ tên người đến sử dụng dịch vụ.');
      }
      if (
        bookingForSomeoneElse &&
        bookedForPhone.trim().length > 0 &&
        !/^\+?[0-9]{9,15}$/.test(bookedForPhone.trim())
      ) {
        throw new Error('Số điện thoại người thân phải gồm 9–15 chữ số.');
      }
      return bookingsApi.createBooking(
        {
          branchId: branch!.id,
          serviceIds: selectedServices.map((s) => s.id),
          staffId: selectedStaff?.id ?? null,
          startAt: selectedSlot!.startAt,
          ...(customerNote.trim() ? { customerNote: customerNote.trim() } : {}),
          ...(selectedPackage
            ? { customerPackageId: selectedPackage.id }
            : appliedVoucher
              ? { voucherCode: appliedVoucher.voucher.code }
              : {}),
          ...(bookingForSomeoneElse && bookedForName.trim()
            ? {
                bookedForName: bookedForName.trim(),
                ...(bookedForPhone.trim()
                  ? { bookedForPhone: bookedForPhone.trim() }
                  : {}),
              }
            : {}),
        },
        idempotencyKey,
      );
    },
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      void queryClient.invalidateQueries({ queryKey: ['myPackages'] });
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
  const discountAmount = selectedPackage
    ? estimatedTotal
    : (appliedVoucher?.discountAmount ?? 0);
  const finalTotal = Math.max(0, estimatedTotal - discountAmount);
  const usablePackages = usablePackagesQuery.data ?? [];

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
              {selectedPackage ? (
                <>
                  <View style={styles.infoRow}>
                    <Text style={styles.label}>Tạm tính</Text>
                    <Text style={styles.value}>{formatVnd(estimatedTotal)}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.discountLabel}>
                      Gói liệu trình ({selectedPackage.packageName})
                    </Text>
                    <Text style={styles.discountValue}>
                      -{formatVnd(discountAmount)}
                    </Text>
                  </View>
                </>
              ) : appliedVoucher ? (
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
                  {selectedPackage
                    ? 'Trừ 1 buổi trực tiếp từ gói liệu trình của bạn (hoàn lại nếu hủy hợp lệ).'
                    : 'Thanh toán trực tiếp tại cửa hàng sau khi sử dụng dịch vụ.'}
                </Text>
              </View>
              <View style={styles.paymentRow}>
                <ShieldTick size={14} color={colors.success} variant="Bold" />
                <Text style={styles.paymentHint}>
                  Miễn phí đổi hoặc hủy lịch trước giờ hẹn theo quy định cửa hàng.
                </Text>
              </View>
            </Card>
          </FadeInView>

          {usablePackages.length > 0 ? (
            <>
              <SectionLabel
                title="Gói liệu trình & Thẻ buổi"
                trailing={`${usablePackages.length} gói khả dụng`}
              />
              <FadeInView delay={60}>
                <Card style={styles.voucherCard}>
                  {usablePackages.map((pkg) => {
                    const isPicked = selectedPackage?.id === pkg.id;
                    return (
                      <AnimatedPressable
                        key={pkg.id}
                        style={[
                          styles.pkgRow,
                          isPicked && styles.pkgRowSelected,
                        ]}
                        onPress={() => {
                          if (isPicked) {
                            setSelectedPackage(null);
                          } else {
                            setAppliedVoucher(null);
                            setVoucherError(null);
                            setSelectedPackage(pkg);
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isPicked }}
                      >
                        <View style={styles.pkgIconBox}>
                          <Gift
                            size={18}
                            color={isPicked ? colors.white : colors.brand}
                            variant="Bold"
                          />
                        </View>
                        <View style={styles.pkgInfo}>
                          <Text style={styles.pkgName} numberOfLines={1}>
                            {pkg.packageName}
                          </Text>
                          <Text style={styles.pkgSub}>
                            Còn {pkg.remainingSessions}/{pkg.totalSessions} buổi ·
                            Trừ 1 buổi cho đơn này
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.pkgBadge,
                            isPicked && styles.pkgBadgeActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.pkgBadgeText,
                              isPicked && styles.pkgBadgeTextActive,
                            ]}
                          >
                            {isPicked ? 'Đang dùng' : 'Dùng'}
                          </Text>
                        </View>
                      </AnimatedPressable>
                    );
                  })}
                </Card>
              </FadeInView>
            </>
          ) : null}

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
              {/* Compact Promo Input (or slim applied bar only for custom/manual codes not listed below) */}
              {appliedVoucher &&
              !(branchVouchersQuery.data ?? []).some(
                (v) => v.code === appliedVoucher.voucher.code,
              ) ? (
                <View style={styles.appliedCompactBar}>
                  <TickCircle size={18} color={colors.success} variant="Bold" />
                  <Text style={styles.appliedCompactText} numberOfLines={1}>
                    Đã áp dụng{' '}
                    <Text style={styles.appliedCompactCode}>
                      {appliedVoucher.voucher.code}
                    </Text>{' '}
                    (−{formatVnd(discountAmount)})
                  </Text>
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
                    placeholder="Nhập mã khác (VD: WELCOME20)..."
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
                          styles.couponCard,
                          isSelected && styles.couponCardSelected,
                          !isEligible && !isSelected && styles.couponCardMuted,
                        ]}
                      >
                        {/* Top Header: Discount Badge + Code + Action */}
                        <View style={styles.couponTopRow}>
                          <View
                            style={[
                              styles.couponAmountBadge,
                              isSelected && styles.couponAmountBadgeSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.couponAmountText,
                                isSelected && styles.couponAmountTextSelected,
                              ]}
                            >
                              {stub.headline}
                            </Text>
                          </View>

                          <View style={styles.couponCodeCol}>
                            <Text style={styles.couponCode} numberOfLines={1}>
                              {v.code}
                            </Text>
                            <Text style={styles.couponCaption} numberOfLines={1}>
                              {stub.caption}
                            </Text>
                          </View>

                          {isSelected ? (
                            <View style={styles.couponSelectedGroup}>
                              <View style={styles.couponAppliedBadge}>
                                <TickCircle
                                  size={14}
                                  color={colors.success}
                                  variant="Bold"
                                />
                                <Text style={styles.couponAppliedText}>
                                  Đã dùng
                                </Text>
                              </View>
                            </View>
                          ) : isEligible ? (
                            <View style={styles.couponUsePill}>
                              <Text style={styles.couponUseText}>Áp dụng</Text>
                            </View>
                          ) : (
                            <Text style={styles.couponDisabledText}>
                              Chưa đủ
                            </Text>
                          )}
                        </View>

                        {/* Authentic Perforated Divider with Left & Right Semicircle Cutouts */}
                        <View style={styles.couponPerforationRow}>
                          <View style={styles.couponNotchLeft} />
                          <View style={styles.couponDashedLine} />
                          <View style={styles.couponNotchRight} />
                        </View>

                        {/* Bottom Full-Width Details (Zero Clipping) */}
                        <View style={styles.couponBottomRow}>
                          <Text style={styles.couponTitle} numberOfLines={2}>
                            {v.title}
                          </Text>
                          <View style={styles.couponMetaRow}>
                            {v.minOrderAmount > 0 ? (
                              <Text
                                style={[
                                  styles.couponCondition,
                                  !isEligible && styles.couponConditionWarn,
                                ]}
                              >
                                {isEligible
                                  ? `Đơn từ ${formatVnd(v.minOrderAmount)}`
                                  : `Cần thêm ${formatVnd(shortfall)}`}
                              </Text>
                            ) : (
                              <Text style={styles.couponCondition}>
                                Áp dụng mọi đơn hàng
                              </Text>
                            )}
                            {isSelected ? (
                              <Text style={styles.couponRemoveHint}>
                                Chạm để gỡ
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </AnimatedPressable>
                    );
                  })}
                </View>
              ) : null}
            </Card>
          </FadeInView>

          <SectionLabel title="Người đến sử dụng dịch vụ" />
          <FadeInView delay={80}>
            <Card style={styles.card}>
              <View style={styles.guestToggleRow}>
                <View style={styles.guestToggleLeft}>
                  <People size={18} color={colors.brand} variant="Bulk" />
                  <View style={styles.flex}>
                    <Text style={styles.guestToggleTitle}>
                      Đặt hộ người thân / bạn bè
                    </Text>
                    <Text style={styles.guestToggleSub}>
                      Tiệm sẽ đón tiếp đúng tên người đến thay bạn
                    </Text>
                  </View>
                </View>
                <ToggleSwitch
                  value={bookingForSomeoneElse}
                  onValueChange={setBookingForSomeoneElse}
                  accessibilityLabel="Đặt hộ người thân / bạn bè"
                />
              </View>

              {bookingForSomeoneElse ? (
                <View style={styles.guestInputs}>
                  <InputField
                    label="Họ tên người đến *"
                    value={bookedForName}
                    onChangeText={setBookedForName}
                    placeholder="VD: Nguyễn Minh Quân"
                  />
                  <InputField
                    label="Số điện thoại người đến (tùy chọn)"
                    value={bookedForPhone}
                    onChangeText={setBookedForPhone}
                    keyboardType="phone-pad"
                    placeholder="0909123456"
                  />
                </View>
              ) : null}
            </Card>
          </FadeInView>

          <SectionLabel title={t.bookingFlow.noteSection} />
          <FadeInView delay={90}>
            <Card style={styles.card}>
              {styleProfileText ? (
                <AnimatedPressable
                  style={styles.styleAutofillPill}
                  onPress={() => setCustomerNote(styleProfileText)}
                  accessibilityRole="button"
                  accessibilityLabel="Điền tự động từ hồ sơ gu cá nhân"
                >
                  <Magicpen size={14} color={colors.brand} variant="Bold" />
                  <Text style={styles.styleAutofillText} numberOfLines={1}>
                    Điền nhanh từ Hồ sơ gu cá nhân của bạn
                  </Text>
                </AnimatedPressable>
              ) : null}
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
  appliedCompactBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colors.successSurface,
    borderWidth: 1,
    borderColor: isDark
      ? 'rgba(52, 211, 153, 0.28)'
      : 'rgba(21, 128, 61, 0.18)',
  },
  appliedCompactText: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
  },
  appliedCompactCode: {
    fontWeight: '700',
    color: colors.success,
  },
  removeVoucherPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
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
  ticketList: {
    gap: 10,
  },
  couponCard: {
    borderRadius: 16,
    backgroundColor: isDark ? '#201D1A' : '#FAF8F5',
    borderWidth: 1,
    borderColor: isDark ? '#322D28' : '#E7E2DA',
    overflow: 'hidden',
  },
  couponCardSelected: {
    borderColor: colors.brand,
    borderWidth: 1.5,
    backgroundColor: isDark ? 'rgba(214, 100, 57, 0.10)' : '#FFF9F6',
  },
  couponCardMuted: {
    opacity: 0.56,
  },
  couponTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
  },
  couponAmountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.brandSurface,
  },
  couponAmountBadgeSelected: {
    backgroundColor: colors.brand,
  },
  couponAmountText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  couponAmountTextSelected: {
    color: colors.white,
  },
  couponCodeCol: {
    flex: 1,
    gap: 1,
  },
  couponCode: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 0.3,
  },
  couponCaption: {
    fontSize: 11,
    color: colors.textMuted,
  },
  couponSelectedGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  couponAppliedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.successSurface,
  },
  couponAppliedText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  couponUsePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brandSurface,
  },
  couponUseText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand,
  },
  couponDisabledText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textMuted,
  },
  couponPerforationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 14,
    position: 'relative',
  },
  couponNotchLeft: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -8,
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderColor: isDark ? '#322D28' : '#E7E2DA',
  },
  couponNotchRight: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: -8,
    backgroundColor: colors.surface,
    borderLeftWidth: 1,
    borderColor: isDark ? '#322D28' : '#E7E2DA',
  },
  couponDashedLine: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22,21,20,0.12)',
    marginHorizontal: 6,
  },
  couponBottomRow: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 4,
  },
  couponTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 19,
  },
  couponMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  couponCondition: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  couponConditionWarn: {
    color: colors.warning,
    fontWeight: '600',
  },
  couponRemoveHint: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textMuted,
  },
  pkgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: isDark ? '#322D28' : '#E7E2DA',
    backgroundColor: isDark ? '#1A1816' : '#FBF8F3',
  },
  pkgRowSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brandSurface,
  },
  pkgIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: isDark ? '#2B241E' : '#F6E8DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pkgInfo: { flex: 1, gap: 2 },
  pkgName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  pkgSub: { fontSize: 12, color: colors.textSecondary },
  pkgBadge: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
  },
  pkgBadgeActive: {
    backgroundColor: colors.brand,
  },
  pkgBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pkgBadgeTextActive: {
    color: colors.white,
  },
  guestToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  guestToggleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  guestToggleTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  guestToggleSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  guestInputs: {
    gap: 10,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: HAIRLINE,
    borderTopColor: colors.separator,
  },
  styleAutofillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.brandSurface,
    alignSelf: 'flex-start',
  },
  styleAutofillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.brand,
  },
});
