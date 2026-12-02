import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight2,
  Calendar,
  Gift,
  Heart,
  Key,
  LogoutCurve,
  Note,
  Setting2,
  TickCircle,
  User,
} from 'iconsax-react-nativejs';
import type {
  CustomerTabParamList,
  RootStackParamList,
} from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
import { loyaltyApi } from '../../shared/api/loyaltyApi';
import { usersApi } from '../../shared/api/usersApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Avatar,
  BottomSheetModal,
  Button,
  Card,
  LargeTitleHeader,
  SectionLabel,
  SettingsRow,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { spacing, TAB_BAR_BOTTOM_INSET } from '../../shared/theme/tokens';

type ProfileNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'ProfileTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function ProfileScreen(): React.JSX.Element {
  const navigation = useNavigation<ProfileNavProp>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();

  const authStatus = useAuthStore((s) => s.status);
  const storedUser = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [showLogoutSheet, setShowLogoutSheet] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => usersApi.getMe(),
    enabled: authStatus === 'authenticated',
  });

  const loyaltyQuery = useQuery({
    queryKey: ['myLoyalty'],
    queryFn: () => loyaltyApi.listMyLoyalty(),
    enabled: authStatus === 'authenticated',
  });

  const redeemMutation = useMutation({
    mutationFn: (businessId: string) => loyaltyApi.redeemReward(businessId),
    onSuccess: (voucher) => {
      void queryClient.invalidateQueries({ queryKey: ['myLoyalty'] });
      Alert.alert(
        'Đổi ưu đãi thành công!',
        `Mã giảm giá 50.000đ của bạn là:\n${voucher.code}\n\nNhập mã này ở bước Xác nhận đặt lịch để sử dụng ngay.`,
      );
    },
    onError: (err) => {
      Alert.alert('Chưa thể đổi ưu đãi', err.message);
    },
  });

  const activeUser = meQuery.data ?? storedUser;

  const handleLogout = async (allDevices: boolean) => {
    setLoggingOut(true);
    try {
      if (allDevices) {
        await authApi.logoutAll();
      } else if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Clear local session even if server token was already expired
    } finally {
      await clearSession();
      queryClient.removeQueries({ queryKey: ['myBookings'] });
      queryClient.removeQueries({ queryKey: ['me'] });
      queryClient.removeQueries({ queryKey: ['notifications'] });
      setLoggingOut(false);
      setShowLogoutSheet(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <LargeTitleHeader title={t.profile.title} />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {authStatus !== 'authenticated' ? (
          <FadeInView delay={0}>
            <Card style={styles.guestCard}>
              <Text style={[styles.guestTitle, { color: colors.textPrimary }]}>
                {t.profile.guestTitle}
              </Text>
              <Text style={[styles.guestDesc, { color: colors.textSecondary }]}>
                {t.profile.guestDesc}
              </Text>
              <View style={styles.guestActions}>
                <Button
                  variant="brand"
                  label={t.profile.login}
                  onPress={() => navigation.navigate('Login')}
                />
                <Button
                  variant="secondary"
                  label={t.profile.register}
                  onPress={() => navigation.navigate('Register')}
                />
              </View>
            </Card>
          </FadeInView>
        ) : (
          <>
            {activeUser ? (
              <FadeInView delay={0}>
                <AnimatedPressable
                  onPress={() => navigation.navigate('EditProfile')}
                  accessibilityRole="button"
                  accessibilityLabel={t.profile.editProfile}
                >
                  <Card style={styles.profileBanner}>
                    <Avatar
                      name={activeUser.fullName}
                      uri={activeUser.avatarUrl}
                      size={60}
                    />
                    <View style={styles.bannerInfo}>
                      <Text
                        style={[
                          styles.bannerName,
                          { color: colors.textPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {activeUser.fullName}
                      </Text>
                      <Text
                        style={[
                          styles.bannerEmail,
                          { color: colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {activeUser.email}
                      </Text>
                      {activeUser.phone ? (
                        <Text
                          style={[
                            styles.bannerPhone,
                            { color: colors.textMuted },
                          ]}
                        >
                          {activeUser.phone}
                        </Text>
                      ) : null}
                    </View>
                    <ArrowRight2
                      size={18}
                      color={colors.textMuted}
                      variant="Linear"
                    />
                  </Card>
                </AnimatedPressable>
              </FadeInView>
            ) : null}

            {(loyaltyQuery.data ?? []).length > 0 ? (
              <>
                <SectionLabel title="Thẻ tích điểm thành viên" />
                <FadeInView delay={20}>
                  <View style={styles.loyaltyStack}>
                    {(loyaltyQuery.data ?? []).map((acc) => (
                      <Card key={acc.id} style={styles.loyaltyCard}>
                        <View style={styles.loyaltyHeader}>
                          <View style={styles.loyaltyTitleCol}>
                            <View style={styles.loyaltyTitleRow}>
                              <Gift
                                size={16}
                                color={colors.brand}
                                variant="Bulk"
                              />
                              <Text
                                style={[
                                  styles.loyaltyBizName,
                                  { color: colors.textPrimary },
                                ]}
                                numberOfLines={1}
                              >
                                {acc.businessName}
                              </Text>
                            </View>
                            <Text
                              style={[
                                styles.loyaltySub,
                                { color: colors.textMuted },
                              ]}
                            >
                              {acc.stampsCount}/{acc.stampsTarget} tem ·{' '}
                              {acc.pointsBalance} điểm tích lũy
                            </Text>
                          </View>
                        </View>

                        <View style={styles.stampsRow}>
                          {Array.from({ length: acc.stampsTarget }).map(
                            (_, idx) => {
                              const filled = idx < acc.stampsCount;
                              return (
                                <View
                                  key={`${acc.id}-st-${idx}`}
                                  style={[
                                    styles.stampCircle,
                                    {
                                      backgroundColor: filled
                                        ? colors.brand
                                        : colors.surfaceMuted,
                                    },
                                  ]}
                                >
                                  <TickCircle
                                    size={18}
                                    color={
                                      filled ? colors.white : colors.textMuted
                                    }
                                    variant={filled ? 'Bold' : 'Linear'}
                                  />
                                </View>
                              );
                            },
                          )}
                        </View>

                        {acc.canRedeemReward ? (
                          <Button
                            variant="brand"
                            label="Đổi 5 tem lấy Voucher 50.000đ"
                            loading={redeemMutation.isPending}
                            onPress={() =>
                              redeemMutation.mutate(acc.businessId)
                            }
                          />
                        ) : (
                          <Text
                            style={[
                              styles.loyaltyHint,
                              { color: colors.textSecondary },
                            ]}
                          >
                            Hoàn tất thêm{' '}
                            {Math.max(0, acc.stampsTarget - acc.stampsCount)}{' '}
                            lượt cắt nữa để nhận mã giảm 50.000đ.
                          </Text>
                        )}
                      </Card>
                    ))}
                  </View>
                </FadeInView>
              </>
            ) : null}

            <SectionLabel title={t.profile.accountSection} />
            <FadeInView delay={35}>
              <Card style={styles.groupedCard}>
                <SettingsRow
                  icon={<User size={18} color={colors.brand} variant="Bulk" />}
                  iconBg={colors.brandSurface}
                  title={t.profile.editProfile}
                  subtitle={t.profile.editProfileSub}
                  onPress={() => navigation.navigate('EditProfile')}
                />
                <SettingsRow
                  icon={
                    <Key size={18} color={colors.secondary} variant="Bulk" />
                  }
                  iconBg={colors.secondarySurface}
                  title={t.profile.changePassword}
                  subtitle={t.profile.changePasswordSub}
                  onPress={() => navigation.navigate('ChangePassword')}
                />
                <SettingsRow
                  icon={
                    <Calendar size={18} color={colors.info} variant="Bulk" />
                  }
                  iconBg={colors.infoSurface}
                  title={t.profile.myBookings}
                  subtitle={t.profile.myBookingsSub}
                  onPress={() => navigation.navigate('AppointmentsTab')}
                />
                <SettingsRow
                  icon={<Heart size={18} color="#EF4444" variant="Bulk" />}
                  iconBg={colors.dangerSurface}
                  title={t.profile.savedWaitlist}
                  subtitle={t.profile.savedWaitlistSub}
                  onPress={() => navigation.navigate('SavedAndWaitlist')}
                  isLast
                />
              </Card>
            </FadeInView>
          </>
        )}

        <SectionLabel title={t.profile.appSection} />
        <FadeInView delay={70}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={
                <Setting2
                  size={18}
                  color={colors.textPrimary}
                  variant="Bulk"
                />
              }
              iconBg={colors.surfaceMuted}
              title={t.profile.settings}
              subtitle={t.profile.settingsSub}
              onPress={() => navigation.navigate('Settings')}
            />
            <SettingsRow
              icon={<Note size={18} color={colors.brand} variant="Bulk" />}
              iconBg={colors.brandSurface}
              title={t.profile.help}
              subtitle={t.profile.helpSub}
              onPress={() => navigation.navigate('HelpSupport')}
              isLast
            />
          </Card>
        </FadeInView>

        {authStatus === 'authenticated' ? (
          <FadeInView delay={100}>
            <Card style={styles.groupedCard}>
              <SettingsRow
                icon={
                  <LogoutCurve size={18} color={colors.danger} variant="Bulk" />
                }
                iconBg={colors.dangerSurface}
                title={t.profile.logout}
                destructive
                onPress={() => setShowLogoutSheet(true)}
                isLast
              />
            </Card>
          </FadeInView>
        ) : null}
      </ScrollView>

      <BottomSheetModal
        visible={showLogoutSheet}
        title={t.profile.logoutSheetTitle}
        onClose={() => {
          if (!loggingOut) setShowLogoutSheet(false);
        }}
      >
        <Text style={[styles.sheetDesc, { color: colors.textSecondary }]}>
          {t.profile.logoutSheetDesc}
        </Text>
        <View style={styles.sheetActions}>
          <Button
            label={t.profile.logoutThisDevice}
            variant="secondary"
            loading={loggingOut}
            onPress={() => {
              void handleLogout(false);
            }}
          />
          <Button
            label={t.profile.logoutAllDevices}
            variant="danger"
            disabled={loggingOut}
            onPress={() => {
              void handleLogout(true);
            }}
          />
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: 4,
    gap: 14,
    paddingBottom: TAB_BAR_BOTTOM_INSET,
  },
  guestCard: {
    gap: 10,
    paddingVertical: 20,
  },
  guestTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  guestDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  guestActions: {
    gap: 10,
    marginTop: 6,
  },
  profileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
  },
  bannerInfo: { flex: 1, gap: 2 },
  bannerName: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  bannerEmail: { fontSize: 14 },
  bannerPhone: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  loyaltyStack: {
    gap: 12,
  },
  loyaltyCard: {
    gap: 12,
  },
  loyaltyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loyaltyTitleCol: {
    flex: 1,
    gap: 2,
  },
  loyaltyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  loyaltyBizName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
  },
  loyaltySub: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  stampsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 2,
  },
  stampCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loyaltyHint: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  groupedCard: {
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  sheetDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  sheetActions: {
    gap: 10,
    marginTop: 4,
  },
});
