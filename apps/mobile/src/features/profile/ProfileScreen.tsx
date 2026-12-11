import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight2,
  Calendar,
  Gift,
  Heart,
  InfoCircle,
  Key,
  LogoutCurve,
  MessageText,
  Setting2,
  Ticket,
  User,
} from '../../shared/components/Icons';
import type {
  CustomerTabParamList,
  RootStackParamList,
} from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
import { chatApi } from '../../shared/api/chatApi';
import { loyaltyApi } from '../../shared/api/loyaltyApi';
import { packagesApi } from '../../shared/api/packagesApi';
import { usersApi } from '../../shared/api/usersApi';
import { clearOfflineBookings } from '../../shared/storage/offlineBookingCache';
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
  const { t, language } = useI18n();
  const isVi = language === 'vi';
  const authStatus = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutSheet, setShowLogoutSheet] = useState(false);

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

  const packagesQuery = useQuery({
    queryKey: ['myPackages'],
    queryFn: () => packagesApi.listMyPackages(),
    enabled: authStatus === 'authenticated',
  });

  const conversationsQuery = useQuery({
    queryKey: ['myConversations'],
    queryFn: () => chatApi.listMyConversations(),
    enabled: authStatus === 'authenticated',
  });

  const activeUser = meQuery.data ?? user;
  const loyaltyAccounts = loyaltyQuery.data ?? [];
  const redeemableCount = loyaltyAccounts.filter(
    (acc) => acc.canRedeemReward,
  ).length;
  const loyaltyValueLabel =
    redeemableCount > 0
      ? isVi
        ? `Đổi ${redeemableCount} quà`
        : `${redeemableCount} reward`
      : loyaltyAccounts.length > 0
        ? isVi
          ? `${loyaltyAccounts.length} thẻ`
          : `${loyaltyAccounts.length} cards`
        : undefined;

  const totalRemainingSessions = (packagesQuery.data ?? [])
    .filter((p) => p.isUsable)
    .reduce((sum, p) => sum + p.remainingSessions, 0);
  const packagesValueLabel =
    totalRemainingSessions > 0
      ? isVi
        ? `${totalRemainingSessions} buổi`
        : `${totalRemainingSessions} left`
      : undefined;

  const unreadChats = conversationsQuery.data?.totalUnread ?? 0;
  const chatValueLabel =
    unreadChats > 0
      ? isVi
        ? `${unreadChats} mới`
        : `${unreadChats} new`
      : undefined;

  const executeLogout = async (allDevices: boolean) => {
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
      await clearOfflineBookings();
      queryClient.removeQueries({ queryKey: ['myBookings'] });
      queryClient.removeQueries({ queryKey: ['me'] });
      queryClient.removeQueries({ queryKey: ['myLoyalty'] });
      queryClient.removeQueries({ queryKey: ['myPackages'] });
      queryClient.removeQueries({ queryKey: ['myConversations'] });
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

            <SectionLabel title={t.profile.accountSection} />
            <FadeInView delay={30}>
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
                  icon={<Gift size={18} color={colors.brand} variant="Bulk" />}
                  iconBg={colors.brandSurface}
                  title={
                    isVi ? 'Thẻ tích điểm thành viên' : 'Member Loyalty Cards'
                  }
                  subtitle={
                    isVi
                      ? 'Tích 5 tem đổi ngay voucher 50.000đ'
                      : 'Collect 5 stamps for a 50k reward voucher'
                  }
                  value={loyaltyValueLabel}
                  onPress={() => navigation.navigate('LoyaltyCards')}
                />
                <SettingsRow
                  icon={
                    <Ticket size={18} color={colors.secondary} variant="Bulk" />
                  }
                  iconBg={colors.secondarySurface}
                  title={
                    isVi ? 'Gói liệu trình & Thẻ buổi' : 'Service Packages'
                  }
                  subtitle={
                    isVi
                      ? 'Theo dõi số buổi còn lại & trừ buổi lúc đặt lịch'
                      : 'Track remaining sessions and redeem at checkout'
                  }
                  value={packagesValueLabel}
                  onPress={() => navigation.navigate('PackagesWallet')}
                />
                <SettingsRow
                  icon={
                    <MessageText size={18} color={colors.brand} variant="Bulk" />
                  }
                  iconBg={colors.brandSurface}
                  title={
                    isVi ? 'Tin nhắn với cửa hàng' : 'Shop Messages'
                  }
                  subtitle={
                    isVi
                      ? 'Trao đổi kiểu tóc, gửi ảnh mẫu & hỗ trợ lịch'
                      : 'Chat with shops, send hair photos & booking help'
                  }
                  value={chatValueLabel}
                  onPress={() => navigation.navigate('ChatInbox')}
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
                  icon={
                    <Heart size={18} color={colors.danger} variant="Bulk" />
                  }
                  iconBg={colors.dangerSurface}
                  title={isVi ? 'Đã lưu & Danh sách chờ' : 'Saved & Waitlist'}
                  subtitle={
                    isVi
                      ? 'Tiệm yêu thích và thông báo slot trống'
                      : 'Favorite shops and open-slot alerts'
                  }
                  onPress={() => navigation.navigate('SavedAndWaitlist')}
                  isLast
                />
              </Card>
            </FadeInView>
          </>
        )}

        <SectionLabel title={t.profile.appSection} />
        <FadeInView delay={65}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={
                <Setting2 size={18} color={colors.brand} variant="Bulk" />
              }
              iconBg={colors.brandSurface}
              title={t.profile.settings}
              subtitle={t.profile.settingsSub}
              onPress={() => navigation.navigate('Settings')}
            />
            <SettingsRow
              icon={
                <InfoCircle size={18} color={colors.info} variant="Bulk" />
              }
              iconBg={colors.infoSurface}
              title={t.profile.help}
              subtitle={t.profile.helpSub}
              onPress={() => navigation.navigate('HelpSupport')}
              isLast
            />
          </Card>
        </FadeInView>

        {authStatus === 'authenticated' ? (
          <FadeInView delay={95}>
            <Card style={styles.groupedCard}>
              <SettingsRow
                icon={
                  <LogoutCurve
                    size={18}
                    color={colors.danger}
                    variant="Bulk"
                  />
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
        onClose={() => setShowLogoutSheet(false)}
      >
        <Text style={[styles.sheetDesc, { color: colors.textSecondary }]}>
          {t.profile.logoutSheetDesc}
        </Text>
        <View style={styles.sheetActions}>
          <Button
            variant="danger"
            label={t.profile.logoutThisDevice}
            loading={loggingOut}
            onPress={() => {
              void executeLogout(false);
            }}
          />
          <Button
            variant="secondary"
            label={t.profile.logoutAllDevices}
            loading={loggingOut}
            onPress={() => {
              void executeLogout(true);
            }}
          />
          <Button
            variant="ghost"
            label={t.common.cancel}
            onPress={() => setShowLogoutSheet(false)}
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
