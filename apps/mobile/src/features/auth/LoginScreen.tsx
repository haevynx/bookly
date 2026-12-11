import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeSlash, FingerScan } from '../../shared/components/Icons';
import { z } from 'zod';
import type { RootStackParamList } from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
import {
  ApiClientError,
  loginWithBiometrics,
} from '../../shared/api/httpClient';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { Button, ErrorBanner } from '../../shared/components/ui';
import {
  type BiometryMeta,
  getBiometryMeta,
  hasBiometricRefreshToken,
} from '../../shared/storage/tokenStorage';
import { useI18n } from '../../shared/i18n';
import { useAppStore } from '../../shared/store/useAppStore';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  AuthField,
  type AuthFieldRef,
  AuthScreenShell,
  authSharedStyles,
} from './AuthFormPrimitives';

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation, route }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();
  const setSession = useAuthStore((s) => s.setSession);
  const biometricLoginEnabled = useAppStore((s) => s.biometricLoginEnabled);
  const passwordRef = useRef<AuthFieldRef>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [biometryMeta, setBiometryMeta] = useState<BiometryMeta | null>(null);
  const [canUseBiometrics, setCanUseBiometrics] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricError, setBiometricError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [meta, hasVault] = await Promise.all([
        getBiometryMeta(),
        hasBiometricRefreshToken(),
      ]);
      if (!active) return;
      setBiometryMeta(meta);
      setCanUseBiometrics(meta.available && biometricLoginEnabled && hasVault);
    })();
    return () => {
      active = false;
    };
  }, [biometricLoginEnabled]);

  const handleBiometricLogin = async () => {
    setBiometricError(null);
    setBiometricLoading(true);
    try {
      const ok = await loginWithBiometrics();
      if (!ok) {
        setBiometricError(
          `Không thể xác thực bằng ${biometryMeta?.label ?? 'sinh trắc học'}. Vui lòng đăng nhập bằng mật khẩu.`,
        );
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (route.params?.returnToBookingConfirm) {
        navigation.goBack();
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
      }
    } finally {
      setBiometricLoading(false);
    }
  };

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) => authApi.login(values),
    onSuccess: async (data) => {
      await setSession(data);
      await queryClient.invalidateQueries({ queryKey: ['myBookings'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (route.params?.returnToBookingConfirm) {
        navigation.goBack();
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
      }
    },
  });

  const submitLogin = () => {
    void handleSubmit((values) => loginMutation.mutate(values))();
  };

  const errorMessage =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.error?.message;

  return (
    <AuthScreenShell
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSub}
      onBack={() => navigation.goBack()}
      footer={
        <View style={authSharedStyles.footerRow}>
          <Text
            style={[authSharedStyles.footerText, { color: colors.textSecondary }]}
          >
            {t.auth.noAccount}
          </Text>
          <AnimatedPressable
            onPress={() =>
              navigation.replace('Register', {
                returnToBookingConfirm: route.params?.returnToBookingConfirm,
              })
            }
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[authSharedStyles.footerLink, { color: colors.brand }]}>
              {t.auth.registerNow}
            </Text>
          </AnimatedPressable>
        </View>
      }
    >
      <FadeInView delay={40} style={authSharedStyles.formStack}>
        {errorMessage || biometricError ? (
          <ErrorBanner message={errorMessage ?? biometricError ?? ''} />
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              label={t.auth.email}
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              placeholder="customer@bookly.vn"
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              ref={passwordRef}
              label={t.auth.password}
              labelRight={
                <AnimatedPressable
                  onPress={() =>
                    navigation.navigate('ForgotPassword', {
                      initialEmail: getValues('email'),
                    })
                  }
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t.auth.forgotLink}
                >
                  <Text style={[styles.forgotLink, { color: colors.brand }]}>
                    {t.auth.forgotLink}
                  </Text>
                </AnimatedPressable>
              }
              rightSlot={
                <AnimatedPressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                  }
                >
                  {showPassword ? (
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
              secureTextEntry={!showPassword}
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={submitLogin}
              placeholder="••••••••"
              error={errors.password?.message}
            />
          )}
        />

        <View style={authSharedStyles.ctaWrap}>
          <Button
            variant="brand"
            label={t.auth.loginBtn}
            loading={loginMutation.isPending}
            onPress={submitLogin}
          />

          {canUseBiometrics ? (
            <Button
              variant="secondary"
              label={t.auth.biometricBtn(biometryMeta?.label ?? 'Biometrics')}
              loading={biometricLoading}
              leftIcon={
                <FingerScan
                  size={18}
                  color={colors.textPrimary}
                  variant="Linear"
                />
              }
              onPress={() => {
                void handleBiometricLogin();
              }}
            />
          ) : null}

          {__DEV__ ? (
            <AnimatedPressable
              style={authSharedStyles.devHintBtn}
              onPress={() => {
                setValue('email', 'customer@bookly.vn');
                setValue('password', 'Customer1234!');
              }}
              accessibilityRole="button"
              accessibilityLabel="Điền nhanh tài khoản khách mẫu"
            >
              <Text
                style={[
                  authSharedStyles.devHintText,
                  { color: colors.textSecondary },
                ]}
              >
                Demo · customer@bookly.vn
              </Text>
            </AnimatedPressable>
          ) : null}
        </View>
      </FadeInView>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  forgotLink: {
    fontSize: 13,
    fontWeight: '600',
  },
});
