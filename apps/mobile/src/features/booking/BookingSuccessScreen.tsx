import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CalendarAdd, TickCircle, Ticket } from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { BookingQrCode } from '../../shared/components/BookingQrCode';
import { Button, StatusBadge } from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { addBookingToCalendar } from '../../shared/utils/calendar';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { HAIRLINE, radii, shadows, spacing } from '../../shared/theme/tokens';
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
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const statusMeta = getBookingStatusMeta(booking.status);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <FadeInView delay={0}>
          <View style={styles.hero}>
            <View style={styles.checkCircle}>
              <TickCircle size={42} color={colors.success} variant="Bold" />
            </View>
            <Text style={styles.title}>{t.bookingFlow.successTitle}</Text>
            <Text style={styles.subtitle}>{t.bookingFlow.successSub}</Text>
          </View>
        </FadeInView>

        {/* Apple Wallet-Style Booking Pass */}
        <FadeInView delay={70}>
          <View style={styles.ticketCard}>
            <View style={styles.ticketHeader}>
              <View style={styles.ticketHeaderLeft}>
                <Ticket
                  size={18}
                  color={colors.brandLight}
                  variant="Bulk"
                />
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
              {(booking.discountAmount ?? 0) > 0 ? (
                <View style={styles.row}>
                  <Text style={styles.label}>
                    Giảm giá ({booking.voucherCodeSnapshot ?? 'Voucher'})
                  </Text>
                  <Text style={styles.discountValue}>
                    -{formatVnd(booking.discountAmount ?? 0)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.row}>
                <Text style={styles.totalLabel}>Thanh toán tại cửa hàng</Text>
                <Text style={styles.total}>
                  {formatVnd(booking.totalPriceAmount)}
                </Text>
              </View>
              <View style={styles.solidDivider} />
              <BookingQrCode value={booking.bookingCode} size={136} />
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={130}>
          <View style={styles.actions}>
            <Button
              variant="brand"
              label={t.bookingFlow.viewBookingDetail}
              onPress={() =>
                navigation.reset({
                  index: 1,
                  routes: [
                    {
                      name: 'CustomerTabs',
                      params: { screen: 'AppointmentsTab' },
                    },
                    {
                      name: 'BookingDetail',
                      params: { bookingId: booking.id },
                    },
                  ],
                })
              }
            />
            <Button
              label={t.bookingFlow.addToCalendar}
              variant="secondary"
              leftIcon={
                <CalendarAdd
                  size={17}
                  color={colors.textPrimary}
                  variant="Linear"
                />
              }
              onPress={() => {
                void addBookingToCalendar(booking);
              }}
            />
            <Button
              label={t.bookingFlow.backHome}
              variant="ghost"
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

const createStyles = (colors: AppColorPalette, isDark: boolean) =>
  StyleSheet.create({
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
    backgroundColor: isDark ? '#241F1B' : '#161514',
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: isDark ? HAIRLINE : 0,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  ticketHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketCode: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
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
  discountValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.success,
    fontVariant: ['tabular-nums'],
  },
  actions: { gap: 10 },
});
