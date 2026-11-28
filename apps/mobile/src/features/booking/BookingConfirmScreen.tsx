import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card as CardIcon,
  Location,
  LoginCurve,
  Note,
  TickCircle,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { bookingsApi } from '../../shared/api/bookingsApi';
import { ApiClientError } from '../../shared/api/httpClient';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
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
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useBookingDraftStore } from '../../shared/store/useBookingDraftStore';
import { colors, HAIRLINE, spacing } from '../../shared/theme/tokens';
import { formatDuration, formatVnd } from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingConfirm'>;

export function BookingConfirmScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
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

  const createBookingMutation = useMutation({
    mutationFn: () =>
      bookingsApi.createBooking(
        {
          branchId: branch!.id,
          serviceIds: selectedServices.map((s) => s.id),
          staffId: selectedStaff?.id ?? null,
          startAt: selectedSlot!.startAt,
          ...(customerNote.trim() ? { customerNote: customerNote.trim() } : {}),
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
      <SafeAreaView style={styles.safeArea}>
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

  const estimatedTotal =
    selectedStaff?.estimatedTotalPriceAmount ??
    selectedServices.reduce((sum, s) => sum + s.effectivePriceAmount, 0);
  const estimatedDuration =
    selectedStaff?.estimatedTotalDurationMinutes ??
    selectedServices.reduce((sum, s) => sum + s.effectiveDurationMinutes, 0);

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
        title="Xác nhận đặt lịch"
        subtitle="Kiểm tra kỹ thông tin trước khi giữ chỗ"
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

          <SectionLabel title="Cửa hàng & thời gian" />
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

          <SectionLabel title="Dịch vụ đã chọn" />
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
              <View style={styles.infoRow}>
                <Text style={styles.totalLabel}>
                  Tổng tạm tính ({formatDuration(estimatedDuration)})
                </Text>
                <Text style={styles.totalValue}>
                  {formatVnd(estimatedTotal)}
                </Text>
              </View>
              <View style={styles.paymentRow}>
                <CardIcon size={14} color={colors.textMuted} variant="Linear" />
                <Text style={styles.paymentHint}>
                  Thanh toán trực tiếp tại cửa hàng sau khi sử dụng dịch vụ.
                </Text>
              </View>
            </Card>
          </FadeInView>

          <SectionLabel title="Ghi chú" />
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
              label="Đăng nhập để hoàn tất đặt lịch"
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
              label="Xác nhận đặt lịch ngay"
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

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  padded: { padding: spacing.md },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  card: { gap: 10 },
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
});
