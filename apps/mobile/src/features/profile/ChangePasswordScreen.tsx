import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Alert } from '../../shared/components/AlertDialog';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeSlash, ShieldTick, TickCircle } from '../../shared/components/Icons';
import { z } from 'zod';
import type { RootStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../shared/api/httpClient';
import { usersApi } from '../../shared/api/usersApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Button,
  ErrorBanner,
  FormField,
  type FormFieldRef,
  ScreenHeader,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { spacing } from '../../shared/theme/tokens';

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại'),
  newPassword: z
    .string()
    .min(8, 'Mật khẩu mới tối thiểu 8 ký tự')
    .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Cần ít nhất 1 chữ và 1 số'),
});

type PasswordFormValues = z.infer<typeof passwordSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

export function ChangePasswordScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();
  const clearSession = useAuthStore((s) => s.clearSession);
  const newPasswordRef = useRef<FormFieldRef>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const watchedNewPassword = watch('newPassword');
  const hasMinLength = watchedNewPassword.length >= 8;
  const hasLetterAndDigit = /^(?=.*[A-Za-z])(?=.*\d).+$/.test(
    watchedNewPassword,
  );

  const changePasswordMutation = useMutation({
    mutationFn: (values: PasswordFormValues) => usersApi.changePassword(values),
    onSuccess: async () => {
      reset();
      await clearSession();
      queryClient.clear();
      Alert.alert(
        'Đã đổi mật khẩu',
        'Tất cả phiên đăng nhập cũ đã được thu hồi. Vui lòng đăng nhập lại bằng mật khẩu mới.',
        [{ text: 'Đăng nhập', onPress: () => navigation.replace('Login') }],
      );
    },
  });

  const submitPassword = () => {
    void handleSubmit((values) => changePasswordMutation.mutate(values))();
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={t.profile.changePassword}
        subtitle={t.profile.changePasswordSub}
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
          <FadeInView delay={0}>
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: colors.brandSurface,
                  borderColor: colors.border,
                },
              ]}
            >
              <ShieldTick size={18} color={colors.brand} variant="Bold" />
              <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                Sau khi cập nhật, toàn bộ phiên đăng nhập cũ sẽ tự động đăng
                xuất để bảo vệ tài khoản.
              </Text>
            </View>
          </FadeInView>

          <FadeInView delay={40} style={styles.formStack}>
            {changePasswordMutation.error ? (
              <ErrorBanner
                message={
                  changePasswordMutation.error instanceof ApiClientError
                    ? changePasswordMutation.error.message
                    : changePasswordMutation.error.message
                }
              />
            ) : null}

            <Controller
              control={control}
              name="currentPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormField
                  label="Mật khẩu hiện tại"
                  rightSlot={
                    <AnimatedPressable
                      onPress={() => setShowCurrent((p) => !p)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showCurrent
                          ? 'Ẩn mật khẩu hiện tại'
                          : 'Hiện mật khẩu hiện tại'
                      }
                    >
                      {showCurrent ? (
                        <EyeSlash
                          size={19}
                          color={colors.textSecondary}
                          variant="Linear"
                        />
                      ) : (
                        <Eye
                          size={19}
                          color={colors.textSecondary}
                          variant="Linear"
                        />
                      )}
                    </AnimatedPressable>
                  }
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  secureTextEntry={!showCurrent}
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="next"
                  onSubmitEditing={() => newPasswordRef.current?.focus()}
                  placeholder="Nhập mật khẩu hiện tại"
                  error={errors.currentPassword?.message}
                />
              )}
            />

            <View style={styles.newPasswordBlock}>
              <Controller
                control={control}
                name="newPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    ref={newPasswordRef}
                    label="Mật khẩu mới"
                    rightSlot={
                      <AnimatedPressable
                        onPress={() => setShowNew((p) => !p)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={
                          showNew ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'
                        }
                      >
                        {showNew ? (
                          <EyeSlash
                            size={19}
                            color={colors.textSecondary}
                            variant="Linear"
                          />
                        ) : (
                          <Eye
                            size={19}
                            color={colors.textSecondary}
                            variant="Linear"
                          />
                        )}
                      </AnimatedPressable>
                    }
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    secureTextEntry={!showNew}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="done"
                    onSubmitEditing={submitPassword}
                    placeholder="Tối thiểu 8 ký tự gồm chữ & số"
                    error={errors.newPassword?.message}
                  />
                )}
              />

              <View style={styles.rulesRow}>
                <View style={styles.ruleItem}>
                  <TickCircle
                    size={15}
                    color={hasMinLength ? colors.success : '#BEB8AF'}
                    variant="Bold"
                  />
                  <Text
                    style={[
                      styles.ruleText,
                      {
                        color: hasMinLength
                          ? colors.success
                          : colors.textMuted,
                      },
                      hasMinLength && styles.ruleTextMet,
                    ]}
                  >
                    Tối thiểu 8 ký tự
                  </Text>
                </View>

                <View style={styles.ruleItem}>
                  <TickCircle
                    size={15}
                    color={hasLetterAndDigit ? colors.success : colors.textMuted}
                    variant="Bold"
                  />
                  <Text
                    style={[
                      styles.ruleText,
                      {
                        color: hasLetterAndDigit
                          ? colors.success
                          : colors.textMuted,
                      },
                      hasLetterAndDigit && styles.ruleTextMet,
                    ]}
                  >
                    Gồm chữ cái &amp; chữ số
                  </Text>
                </View>
              </View>
            </View>
          </FadeInView>
        </ScrollView>

        <StickyFooterBar>
          <Button
            variant="brand"
            label={t.common.save}
            loading={changePasswordMutation.isPending}
            onPress={submitPassword}
          />
        </StickyFooterBar>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: spacing.xl,
    gap: 20,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  formStack: {
    gap: 18,
  },
  newPasswordBlock: {
    gap: 10,
  },
  rulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingHorizontal: 2,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ruleText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  ruleTextMet: {
    fontWeight: '600',
  },
});
