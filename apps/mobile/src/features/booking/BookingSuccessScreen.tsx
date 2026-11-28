import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  CalendarTick,
  Home2,
  TickCircle,
  Ticket,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { Button, StatusBadge } from '../../shared/components/ui';
import {
  colors,
  HAIRLINE,
  radii,
  shadows,
  spacing,
} from '../../shared/theme/tokens';
import {
  formatIsoDateTime,
  formatVnd,
  getBookingStatusMeta,
} from '../../shared/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingSuccess'>;

export function BookingSuccessScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { booking } = route.params;
  const statusMeta = getBookingStatusMeta(booking.status);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <FadeInView delay={0}>
          <View style={styles.hero}>
            <View style={styles.checkCircle}>
              <TickCircle size={42} color={colors.success} variant="Bold" />
            </View>
            <Text style={styles.title}>Giữ chỗ thành công</Text>
            <Text style={styles.subtitle}>
              Lịch hẹn của bạn đã được lưu trên hệ thống Bookly
            </Text>
          </View>
        </FadeInView>

        {/* Apple Wallet-Style Booking Pass */}
        <FadeInView delay={70}>
          <View style={styles.ticketCard}>
            <View style={styles.ticketHeader}>
              <View style={styles.ticketHeaderLeft}>
                <Ticket size={18} color={colors.brandLight} variant="Bulk" />
                <Text style={styles.ticketCode}>{booking.bookingCode}</Text>
              </View>
              <StatusBadge
                label={statusMeta.label}
                color={statusMeta.color}
                backgroundColor={statusMeta.backgroundColor}
              />
            </View>

            <View style={styles.perforationWrap}>
              <View style={styles.notchLeft} />
              <View style={styles.dashedLine} />
              <View style={styles.notchRight} />
            </View>

            <View style={styles.ticketBody}>
              <View style={styles.row}>
                <Text style={styles.label}>Chi nhánh</Text>
                <Text style={styles.value}>{booking.branch.name}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Thời gian</Text>
                <Text style={styles.value}>
                  {formatIsoDateTime(booking.startAt)}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Chuyên viên</Text>
                <Text style={styles.value}>{booking.staff.displayName}</Text>
              </View>
              <View style={styles.solidDivider} />
              <View style={styles.row}>
                <Text style={styles.totalLabel}>Thanh toán tại cửa hàng</Text>
                <Text style={styles.total}>
                  {formatVnd(booking.totalPriceAmount)}
                </Text>
              </View>
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={130}>
          <View style={styles.actions}>
            <Button
              variant="brand"
              label="Xem chi tiết lịch hẹn"
              leftIcon={
                <CalendarTick size={18} color={colors.white} variant="Linear" />
              }
              onPress={() =>
                navigation.replace('BookingDetail', { bookingId: booking.id })
              }
            />
            <Button
              label="Về trang chủ"
              variant="secondary"
              leftIcon={
                <Home2 size={18} color={colors.textPrimary} variant="Linear" />
              }
              onPress={() =>
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'CustomerTabs' }],
                })
              }
            />
          </View>
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: {
    padding: spacing.lg,
    gap: 24,
    flexGrow: 1,
    justifyContent: 'center',
  },
  hero: { alignItems: 'center', gap: 8 },
  checkCircle: {
    width: 78,
    height: 78,
    borderRadius: radii.full,
    backgroundColor: colors.successSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
  ticketCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    overflow: 'hidden',
    ...shadows.floating,
  },
  ticketHeader: {
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketCode: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  perforationWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    height: 18,
  },
  notchLeft: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.background,
    marginLeft: -9,
  },
  notchRight: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.background,
    marginRight: -9,
  },
  dashedLine: {
    flex: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderStrong,
    borderStyle: 'dashed',
    marginHorizontal: 8,
  },
  ticketBody: {
    padding: 18,
    gap: 11,
  },
  solidDivider: {
    height: HAIRLINE,
    backgroundColor: colors.separator,
    marginVertical: 2,
  },
  row: {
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
    textAlign: 'right',
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  total: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.brand,
    fontVariant: ['tabular-nums'],
  },
  actions: { gap: 10 },
});
