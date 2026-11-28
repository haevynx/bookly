import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import {
  MagicStar,
  Notification,
  Refresh2,
  Setting2,
  ShieldTick,
} from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  Card,
  InputField,
  ScreenHeader,
  SectionLabel,
  SettingsRow,
} from '../../shared/components/ui';
import { useAppStore } from '../../shared/store/useAppStore';
import { colors, spacing } from '../../shared/theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const apiBaseUrl = useAppStore((s) => s.apiBaseUrl);
  const setApiBaseUrl = useAppStore((s) => s.setApiBaseUrl);
  const resetOnboarding = useAppStore((s) => s.resetOnboarding);
  const bookingRemindersEnabled = useAppStore((s) => s.bookingRemindersEnabled);
  const promoUpdatesEnabled = useAppStore((s) => s.promoUpdatesEnabled);
  const setBookingRemindersEnabled = useAppStore(
    (s) => s.setBookingRemindersEnabled,
  );
  const setPromoUpdatesEnabled = useAppStore((s) => s.setPromoUpdatesEnabled);

  const [devUrlInput, setDevUrlInput] = useState(apiBaseUrl);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenHeader
        title="Cài đặt"
        subtitle="Tùy chỉnh trải nghiệm Bookly"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SectionLabel title="Thông báo" />
        <FadeInView delay={0}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={
                <Notification size={18} color={colors.brand} variant="Bulk" />
              }
              iconBg={colors.brandSurface}
              title="Nhắc lịch hẹn"
              subtitle="Thông báo xác nhận, đổi giờ và hủy lịch"
              trailing={
                <Switch
                  value={bookingRemindersEnabled}
                  onValueChange={setBookingRemindersEnabled}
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
              title="Gợi ý cửa hàng mới"
              subtitle="Cập nhật Barber & Salon nổi bật gần bạn"
              trailing={
                <Switch
                  value={promoUpdatesEnabled}
                  onValueChange={setPromoUpdatesEnabled}
                  trackColor={{ false: colors.surfaceMuted, true: colors.brand }}
                  thumbColor={colors.white}
                />
              }
              isLast
            />
          </Card>
        </FadeInView>

        <SectionLabel title="Ứng dụng" />
        <FadeInView delay={40}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={<Refresh2 size={18} color={colors.info} variant="Bulk" />}
              iconBg={colors.infoSurface}
              title="Xem lại giới thiệu ứng dụng"
              subtitle="Mở lại màn hình Onboarding & Welcome"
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
                <ShieldTick size={18} color={colors.success} variant="Bulk" />
              }
              iconBg={colors.successSurface}
              title="Ngôn ngữ"
              value="Tiếng Việt"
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
              title="Phiên bản ứng dụng"
              value="1.0.0"
              isLast
            />
          </Card>
        </FadeInView>

        {__DEV__ ? (
          <>
            <SectionLabel title="Cấu hình máy chủ (Dev)" />
            <FadeInView delay={80}>
              <Card style={styles.devCard}>
                <InputField
                  label="API Base URL"
                  value={devUrlInput}
                  onChangeText={setDevUrlInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Button
                  label="Áp dụng API URL"
                  variant="secondary"
                  onPress={() => {
                    setApiBaseUrl(devUrlInput);
                    void queryClient.invalidateQueries();
                    Alert.alert('Đã cập nhật', `API URL: ${devUrlInput}`);
                  }}
                />
              </Card>
            </FadeInView>
          </>
        ) : null}

        <View style={styles.footerCaption}>
          <Text style={styles.captionText}>
            Bookly · Nền tảng đặt lịch Barber Shop &amp; Hair Salon
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  groupedCard: {
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  devCard: { gap: 12 },
  footerCaption: {
    alignItems: 'center',
    paddingTop: 8,
  },
  captionText: {
    fontSize: 12.5,
    color: colors.textMuted,
  },
});
