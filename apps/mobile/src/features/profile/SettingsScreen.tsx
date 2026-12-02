import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DocumentText,
  FingerScan,
  Global,
  MagicStar,
  Moon,
  Notification,
  Refresh2,
  Setting2,
  ShieldSecurity,
  Trash,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../shared/api/httpClient';
import { usersApi } from '../../shared/api/usersApi';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import {
  BottomSheetModal,
  Button,
  Card,
  ErrorBanner,
  FormField,
  InputField,
  ScreenHeader,
  SectionLabel,
  SegmentedControl,
  SettingsRow,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import {
  type BiometryMeta,
  clearBiometricRefreshToken,
  getBiometryMeta,
  loadRefreshToken,
  saveBiometricRefreshToken,
} from '../../shared/storage/tokenStorage';
import {
  type AppLanguage,
  type ThemePreference,
  useAppStore,
} from '../../shared/store/useAppStore';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { HAIRLINE, spacing } from '../../shared/theme/tokens';
import { requestNotificationPermission } from '../../shared/utils/permissions';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors, preference, setPreference } = useTheme();
  const { language, setLanguage, t } = useI18n();

  const apiBaseUrl = useAppStore((s) => s.apiBaseUrl);
  const setApiBaseUrl = useAppStore((s) => s.setApiBaseUrl);
  const resetOnboarding = useAppStore((s) => s.resetOnboarding);
  const bookingRemindersEnabled = useAppStore((s) => s.bookingRemindersEnabled);
  const promoUpdatesEnabled = useAppStore((s) => s.promoUpdatesEnabled);
  const setBookingRemindersEnabled = useAppStore(
    (s) => s.setBookingRemindersEnabled,
  );
  const setPromoUpdatesEnabled = useAppStore((s) => s.setPromoUpdatesEnabled);
  const biometricLoginEnabled = useAppStore((s) => s.biometricLoginEnabled);
  const setBiometricLoginEnabled = useAppStore(
    (s) => s.setBiometricLoginEnabled,
  );

  const authStatus = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [devUrlInput, setDevUrlInput] = useState(apiBaseUrl);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [biometryMeta, setBiometryMeta] = useState<BiometryMeta>({
    available: false,
    type: null,
    label: 'Face ID / Touch ID',
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (password: string) => usersApi.deleteMe(password),
    onSuccess: async () => {
      setShowDeleteSheet(false);
      setDeletePassword('');
      setBiometricLoginEnabled(false);
      await clearSession();
      queryClient.clear();
      Alert.alert(t.settings.deleteSuccessTitle, t.settings.deleteSuccessMsg);
      navigation.reset({
        index: 0,
        routes: [{ name: 'Welcome' }],
      });
    },
  });

  useEffect(() => {
    void getBiometryMeta().then(setBiometryMeta);
  }, []);

  const themeOptions: Array<{ key: ThemePreference; label: string }> = [
    { key: 'system', label: t.settings.themeSystem },
    { key: 'light', label: t.settings.themeLight },
    { key: 'dark', label: t.settings.themeDark },
  ];

  const languageOptions: Array<{ key: AppLanguage; label: string }> = [
    { key: 'vi', label: 'Tiếng Việt' },
    { key: 'en', label: 'English' },
  ];

  const handleToggleBiometric = async (next: boolean) => {
    if (!next) {
      await clearBiometricRefreshToken();
      setBiometricLoginEnabled(false);
      return;
    }

    if (!biometryMeta.available) {
      Alert.alert(
        language === 'vi' ? 'Thiết bị chưa hỗ trợ' : 'Not available',
        language === 'vi'
          ? `Thiết bị hiện tại chưa bật hoặc không hỗ trợ ${biometryMeta.label}.`
          : `This device does not support or has not enabled ${biometryMeta.label}.`,
      );
      return;
    }

    if (authStatus !== 'authenticated' || !user) {
      Alert.alert(
        language === 'vi' ? 'Cần đăng nhập trước' : 'Sign in required',
        language === 'vi'
          ? `Vui lòng đăng nhập tài khoản Bookly trước khi kích hoạt ${biometryMeta.label}.`
          : `Please sign in to your Bookly account before enabling ${biometryMeta.label}.`,
      );
      return;
    }

    const token = refreshToken ?? (await loadRefreshToken());
    if (!token) {
      Alert.alert(
        language === 'vi' ? 'Không tìm thấy phiên' : 'No active session',
        language === 'vi'
          ? 'Vui lòng đăng nhập lại rồi bật tính năng này.'
          : 'Please sign in again before enabling biometrics.',
      );
      return;
    }

    const saved = await saveBiometricRefreshToken(user.email, token);
    if (!saved) {
      Alert.alert(
        language === 'vi' ? 'Không thể kích hoạt' : 'Activation failed',
        language === 'vi'
          ? `Không thể lưu khóa bảo mật ${biometryMeta.label} vào Keychain.`
          : `Could not store ${biometryMeta.label} key in device Keychain.`,
      );
      return;
    }

    setBiometricLoginEnabled(true);
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title={t.settings.title}
        subtitle={t.settings.subtitle}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Appearance & Language */}
        <SectionLabel title={t.settings.appearanceSection} />
        <FadeInView delay={0}>
          <Card style={styles.preferenceCard}>
            <View style={styles.prefBlock}>
              <View style={styles.prefHeader}>
                <View
                  style={[
                    styles.prefIconBox,
                    { backgroundColor: colors.brandSurface },
                  ]}
                >
                  <Moon size={18} color={colors.brand} variant="Bulk" />
                </View>
                <Text style={[styles.prefTitle, { color: colors.textPrimary }]}>
                  {t.settings.themeLabel}
                </Text>
              </View>
              <SegmentedControl
                options={themeOptions}
                value={preference}
                onChange={setPreference}
              />
            </View>

            <View
              style={[
                styles.prefDivider,
                { backgroundColor: colors.separator },
              ]}
            />

            <View style={styles.prefBlock}>
              <View style={styles.prefHeader}>
                <View
                  style={[
                    styles.prefIconBox,
                    { backgroundColor: colors.secondarySurface },
                  ]}
                >
                  <Global size={18} color={colors.secondary} variant="Bulk" />
                </View>
                <View style={styles.prefTextCol}>
                  <Text
                    style={[styles.prefTitle, { color: colors.textPrimary }]}
                  >
                    {t.settings.languageLabel}
                  </Text>
                  <Text style={[styles.prefSub, { color: colors.textMuted }]}>
                    {t.settings.languageSubtitle}
                  </Text>
                </View>
              </View>
              <SegmentedControl
                options={languageOptions}
                value={language}
                onChange={setLanguage}
              />
            </View>
          </Card>
        </FadeInView>

        {/* Biometric Security */}
        <SectionLabel title={t.settings.securitySection} />
        <FadeInView delay={30}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={
                <FingerScan size={18} color={colors.brand} variant="Bulk" />
              }
              iconBg={colors.brandSurface}
              title={t.settings.biometricTitle(biometryMeta.label)}
              subtitle={
                biometryMeta.available
                  ? t.settings.biometricReady
                  : t.settings.biometricUnavailable
              }
              trailing={
                <Switch
                  value={biometricLoginEnabled}
                  disabled={!biometryMeta.available}
                  onValueChange={(val) => {
                    void handleToggleBiometric(val);
                  }}
                  trackColor={{ false: colors.surfaceMuted, true: colors.brand }}
                  thumbColor={colors.white}
                />
              }
              isLast
            />
          </Card>
        </FadeInView>

        {/* Notifications */}
        <SectionLabel title={t.settings.notificationsSection} />
        <FadeInView delay={55}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={
                <Notification size={18} color={colors.brand} variant="Bulk" />
              }
              iconBg={colors.brandSurface}
              title={t.settings.remindersTitle}
              subtitle={t.settings.remindersSub}
              trailing={
                <Switch
                  value={bookingRemindersEnabled}
                  onValueChange={(val) => {
                    setBookingRemindersEnabled(val);
                    if (val) {
                      void requestNotificationPermission({
                        promptSettingsOnDeny: true,
                      });
                    }
                  }}
                  trackColor={{ false: colors.surfaceMuted, true: colors.brand }}
                  thumbColor={colors.white}
                />
              }
            />
            <SettingsRow
              icon={
                <MagicStar size={18} color={colors.secondary} variant="Bulk" />
              }
              iconBg={colors.secondarySurface}
              title={t.settings.promoTitle}
              subtitle={t.settings.promoSub}
              trailing={
                <Switch
                  value={promoUpdatesEnabled}
                  onValueChange={(val) => {
                    setPromoUpdatesEnabled(val);
                    if (val) {
                      void requestNotificationPermission({
                        promptSettingsOnDeny: true,
                      });
                    }
                  }}
                  trackColor={{ false: colors.surfaceMuted, true: colors.brand }}
                  thumbColor={colors.white}
                />
              }
              isLast
            />
          </Card>
        </FadeInView>

        {/* Application */}
        <SectionLabel title={t.settings.appSection} />
        <FadeInView delay={80}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={<Refresh2 size={18} color={colors.info} variant="Bulk" />}
              iconBg={colors.infoSurface}
              title={t.settings.replayOnboarding}
              subtitle={t.settings.replayOnboardingSub}
              onPress={() => {
                resetOnboarding();
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'Onboarding' }],
                });
              }}
            />
            <SettingsRow
              icon={
                <ShieldSecurity
                  size={18}
                  color={colors.success}
                  variant="Bulk"
                />
              }
              iconBg={colors.successSurface}
              title={language === 'vi' ? 'Chính sách bảo mật' : 'Privacy Policy'}
              subtitle={
                language === 'vi'
                  ? 'Cách Bookly bảo vệ dữ liệu cá nhân'
                  : 'How Bookly protects your data'
              }
              onPress={() =>
                navigation.navigate('LegalDocument', { type: 'privacy' })
              }
            />
            <SettingsRow
              icon={
                <DocumentText
                  size={18}
                  color={colors.brand}
                  variant="Bulk"
                />
              }
              iconBg={colors.brandSurface}
              title={
                language === 'vi' ? 'Điều khoản sử dụng' : 'Terms of Service'
              }
              subtitle={
                language === 'vi'
                  ? 'Quy định đặt lịch và sử dụng ứng dụng'
                  : 'Booking rules and app terms'
              }
              onPress={() =>
                navigation.navigate('LegalDocument', { type: 'terms' })
              }
            />
            <SettingsRow
              icon={
                <Setting2
                  size={18}
                  color={colors.textPrimary}
                  variant="Bulk"
                />
              }
              iconBg={colors.surfaceMuted}
              title={t.settings.version}
              value="1.0.0"
              isLast
            />
          </Card>
        </FadeInView>

        {authStatus === 'authenticated' ? (
          <>
            <SectionLabel title={t.settings.dangerSection} />
            <FadeInView delay={95}>
              <Card style={styles.groupedCard}>
                <SettingsRow
                  icon={<Trash size={18} color={colors.danger} variant="Bulk" />}
                  iconBg={colors.dangerSurface}
                  title={t.settings.deleteAccount}
                  subtitle={t.settings.deleteAccountSub}
                  destructive
                  isLast
                  onPress={() => {
                    deleteAccountMutation.reset();
                    setDeletePassword('');
                    setShowDeleteSheet(true);
                  }}
                />
              </Card>
            </FadeInView>
          </>
        ) : null}

        {__DEV__ ? (
          <>
            <SectionLabel title={t.settings.devServer} />
            <FadeInView delay={100}>
              <Card style={styles.devCard}>
                <FormField
                  label="API Base URL"
                  value={devUrlInput}
                  onChangeText={setDevUrlInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Button
                  label={t.settings.applyApiUrl}
                  variant="secondary"
                  onPress={() => {
                    setApiBaseUrl(devUrlInput);
                    void queryClient.invalidateQueries();
                    Alert.alert('API URL', devUrlInput);
                  }}
                />
              </Card>
            </FadeInView>
          </>
        ) : null}

        <View style={styles.footerCaption}>
          <Text style={[styles.captionText, { color: colors.textMuted }]}>
            {t.settings.footer}
          </Text>
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={showDeleteSheet}
        title={t.settings.deleteSheetTitle}
        onClose={() => {
          if (!deleteAccountMutation.isPending) {
            setShowDeleteSheet(false);
          }
        }}
      >
        <Text style={[styles.deleteDesc, { color: colors.textSecondary }]}>
          {t.settings.deleteSheetDesc}
        </Text>

        {deleteAccountMutation.error ? (
          <ErrorBanner
            message={
              deleteAccountMutation.error instanceof ApiClientError
                ? deleteAccountMutation.error.message
                : deleteAccountMutation.error.message
            }
          />
        ) : null}

        <InputField
          label={t.settings.deletePasswordLabel}
          value={deletePassword}
          onChangeText={setDeletePassword}
          placeholder={t.settings.deletePasswordPlaceholder}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={styles.deleteActions}>
          <Button
            label={t.settings.deleteConfirmBtn}
            variant="danger"
            disabled={deletePassword.trim().length === 0}
            loading={deleteAccountMutation.isPending}
            onPress={() => deleteAccountMutation.mutate(deletePassword)}
          />
          <Button
            label={t.settings.deleteKeepBtn}
            variant="secondary"
            disabled={deleteAccountMutation.isPending}
            onPress={() => setShowDeleteSheet(false)}
          />
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  preferenceCard: {
    gap: 14,
  },
  prefBlock: {
    gap: 11,
  },
  prefHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  prefIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefTextCol: {
    flex: 1,
    gap: 1,
  },
  prefTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  prefSub: {
    fontSize: 12.5,
  },
  prefDivider: {
    height: HAIRLINE,
  },
  groupedCard: {
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  devCard: { gap: 12 },
  deleteDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  deleteActions: {
    gap: spacing.sm,
    marginTop: 4,
  },
  footerCaption: {
    alignItems: 'center',
    paddingTop: 8,
  },
  captionText: {
    fontSize: 12.5,
  },
});
