import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight2,
  Calendar,
  Key,
  LoginCurve,
  LogoutCurve,
  Note,
  Setting2,
  User,
} from 'iconsax-react-nativejs';
import type {
  CustomerTabParamList,
  RootStackParamList,
} from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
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
import { useAuthStore } from '../../shared/store/useAuthStore';
import {
  colors,
  spacing,
  TAB_BAR_BOTTOM_INSET,
} from '../../shared/theme/tokens';

type ProfileNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'ProfileTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function ProfileScreen(): React.JSX.Element {
  const navigation = useNavigation<ProfileNavProp>();
  const queryClient = useQueryClient();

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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LargeTitleHeader title="Tài khoản" />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {authStatus !== 'authenticated' ? (
          <FadeInView delay={0}>
            <Card style={styles.guestCard}>
              <Text style={styles.guestTitle}>Đăng nhập vào Bookly</Text>
              <Text style={styles.guestDesc}>
                Đồng bộ lịch hẹn, lưu hồ sơ cá nhân và nhận thông báo xác nhận
                từ cửa hàng.
              </Text>
              <View style={styles.guestActions}>
                <Button
                  variant="brand"
                  label="Đăng nhập"
                  leftIcon={
                    <LoginCurve
                      size={18}
                      color={colors.white}
                      variant="Linear"
                    />
                  }
                  onPress={() => navigation.navigate('Login')}
                />
                <Button
                  variant="secondary"
                  label="Tạo tài khoản mới"
                  onPress={() => navigation.navigate('Register')}
                />
              </View>
            </Card>
          </FadeInView>
        ) : (
          <>
            {/* Apple ID Style Profile Card */}
            {activeUser ? (
              <FadeInView delay={0}>
                <AnimatedPressable
                  onPress={() => navigation.navigate('EditProfile')}
                  accessibilityRole="button"
                  accessibilityLabel="Chỉnh sửa hồ sơ cá nhân"
                >
                  <Card style={styles.profileBanner}>
                    <Avatar name={activeUser.fullName} size={60} />
                    <View style={styles.bannerInfo}>
                      <Text style={styles.bannerName} numberOfLines={1}>
                        {activeUser.fullName}
                      </Text>
                      <Text style={styles.bannerEmail} numberOfLines={1}>
                        {activeUser.email}
                      </Text>
                      {activeUser.phone ? (
                        <Text style={styles.bannerPhone}>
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

            {/* Account Section */}
            <SectionLabel title="Tài khoản" />
            <FadeInView delay={35}>
              <Card style={styles.groupedCard}>
                <SettingsRow
                  icon={<User size={18} color={colors.brand} variant="Bulk" />}
                  iconBg={colors.brandSurface}
                  title="Chỉnh sửa hồ sơ"
                  subtitle="Họ tên & số điện thoại liên hệ"
                  onPress={() => navigation.navigate('EditProfile')}
                />
                <SettingsRow
                  icon={
                    <Key size={18} color={colors.secondary} variant="Bulk" />
                  }
                  iconBg={colors.secondarySurface}
                  title="Đổi mật khẩu & Bảo mật"
                  subtitle="Cập nhật mật khẩu tài khoản"
                  onPress={() => navigation.navigate('ChangePassword')}
                />
                <SettingsRow
                  icon={
                    <Calendar size={18} color={colors.info} variant="Bulk" />
                  }
                  iconBg={colors.infoSurface}
                  title="Lịch hẹn của tôi"
                  subtitle="Xem lịch sắp tới và lịch sử"
                  onPress={() => navigation.navigate('AppointmentsTab')}
                  isLast
                />
              </Card>
            </FadeInView>
          </>
        )}

        {/* App Settings & Help Section */}
        <SectionLabel title="Ứng dụng" />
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
              title="Cài đặt"
              subtitle="Thông báo, giới thiệu ứng dụng & kết nối"
              onPress={() => navigation.navigate('Settings')}
            />
            <SettingsRow
              icon={<Note size={18} color={colors.brand} variant="Bulk" />}
              iconBg={colors.brandSurface}
              title="Trợ giúp & Hỗ trợ"
              subtitle="Câu hỏi thường gặp & liên hệ Bookly"
              onPress={() => navigation.navigate('HelpSupport')}
              isLast
            />
          </Card>
        </FadeInView>

        {/* Session Sign-Out Row */}
        {authStatus === 'authenticated' ? (
          <FadeInView delay={100}>
            <Card style={styles.groupedCard}>
              <SettingsRow
                icon={
                  <LogoutCurve size={18} color={colors.danger} variant="Bulk" />
                }
                iconBg={colors.dangerSurface}
                title="Đăng xuất"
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
        title="Đăng xuất tài khoản"
        onClose={() => {
          if (!loggingOut) setShowLogoutSheet(false);
        }}
      >
        <Text style={styles.sheetDesc}>
          Chọn đăng xuất trên thiết bị này hoặc thu hồi phiên trên mọi thiết bị
          đã đăng nhập.
        </Text>
        <View style={styles.sheetActions}>
          <Button
            label="Đăng xuất thiết bị này"
            variant="secondary"
            loading={loggingOut}
            onPress={() => {
              void handleLogout(false);
            }}
          />
          <Button
            label="Đăng xuất khỏi mọi thiết bị"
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
  safeArea: { flex: 1, backgroundColor: colors.background },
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
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  guestDesc: {
    fontSize: 14,
    color: colors.textSecondary,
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
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  bannerEmail: { fontSize: 14, color: colors.textSecondary },
  bannerPhone: {
    fontSize: 13,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  groupedCard: {
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  sheetDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  sheetActions: {
    gap: 10,
    marginTop: 4,
  },
});
