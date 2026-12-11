import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeSlash, TickCircle } from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
import { ApiClientError } from '../../shared/api/httpClient';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { Text } from '../../shared/components/Text';
import { Button, ErrorBanner, type FormFieldRef } from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, shadows } from '../../shared/theme/tokens';
import {
  AuthField,
  AuthScreenShell,
  authSharedStyles,
} from './AuthFormPrimitives';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

type Step = 'request' | 'verify' | 'done';

export function ForgotPasswordScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const isVi = language === 'vi';

  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState(route.params?.initialEmail ?? '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [resendSeconds, setResendSeconds] = useState(0);

  const newPassRef = useRef<FormFieldRef>(null);
  const confirmPassRef = useRef<FormFieldRef>(null);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const requestOtpMutation = useMutation({
    mutationFn: (normalizedEmail: string) => authApi.forgotPassword(normalizedEmail),
    onSuccess: () => {
      setFieldError(undefined);
      setStep('verify');
      setResendSeconds(60);
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (payload: { email: string; otp: string; newPassword: string }) =>
      authApi.resetPassword(payload),
    onSuccess: () => {
      setFieldError(undefined);
      setStep('done');
    },
  });

  const handleRequestOtp = () => {
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError(
        isVi
          ? 'Vui lòng nhập địa chỉ email hợp lệ'
          : 'Please enter a valid email address',
      );
      return;
    }
    setFieldError(undefined);
    setEmail(trimmed);
    requestOtpMutation.mutate(trimmed);
  };

  const handleResetPassword = () => {
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setFieldError(
        isVi
          ? 'Vui lòng nhập đủ 6 chữ số mã xác nhận OTP'
          : 'Please enter the 6-digit OTP code',
      );
      return;
    }
    if (newPassword.length < 8) {
      setFieldError(
        isVi
          ? 'Mật khẩu mới phải có tối thiểu 8 ký tự'
          : 'New password must be at least 8 characters',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldError(
        isVi ? 'Mật khẩu xác nhận chưa khớp' : 'Confirmation password does not match',
      );
      return;
    }
    setFieldError(undefined);
    resetPasswordMutation.mutate({
      email: email.trim().toLowerCase(),
      otp: cleanOtp,
      newPassword,
    });
  };

  const apiError =
    requestOtpMutation.error instanceof ApiClientError
      ? requestOtpMutation.error.message
      : requestOtpMutation.error?.message ??
        (resetPasswordMutation.error instanceof ApiClientError
          ? resetPasswordMutation.error.message
          : resetPasswordMutation.error?.message);

  return (
    <AuthScreenShell
      title={t.auth.forgotTitle}
      subtitle={
        step === 'verify'
          ? isVi
            ? `Nhập mã xác nhận 6 số đã cấp cho ${email} và đặt mật khẩu mới.`
            : `Enter the 6-digit code issued for ${email} and set a new password.`
          : t.auth.forgotSub
      }
      onBack={() => {
        if (step === 'verify') {
          setStep('request');
          setFieldError(undefined);
        } else {
          navigation.goBack();
        }
      }}
      footer={
        <View style={authSharedStyles.footerRow}>
          <Text
            style={[authSharedStyles.footerText, { color: colors.textSecondary }]}
          >
            {t.auth.rememberedPassword}
          </Text>
          <AnimatedPressable
            onPress={() => navigation.goBack()}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[authSharedStyles.footerLink, { color: colors.brand }]}>
              {t.auth.backToLogin}
            </Text>
          </AnimatedPressable>
        </View>
      }
    >
      {step === 'done' ? (
        <FadeInView
          delay={30}
          style={[
            styles.successCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderSubtle,
            },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: colors.successSurface },
            ]}
          >
            <TickCircle size={30} color={colors.success} variant="Bold" />
          </View>
          <Text style={[styles.successTitle, { color: colors.textPrimary }]}>
            {isVi ? 'Đặt lại mật khẩu thành công' : 'Password reset complete'}
          </Text>
          <Text style={[styles.successDesc, { color: colors.textSecondary }]}>
            {isVi
              ? 'Mật khẩu mới của bạn đã được cập nhật và toàn bộ phiên đăng nhập cũ đã được đăng xuất để đảm bảo an toàn.'
              : 'Your password has been updated and all previous sessions were signed out for security.'}
          </Text>

          <View style={styles.successActions}>
            <Button
              variant="brand"
              label={t.auth.backToLogin}
              onPress={() => navigation.replace('Login')}
            />
          </View>
        </FadeInView>
      ) : step === 'verify' ? (
        <FadeInView delay={30} style={authSharedStyles.formStack}>
          {apiError ? <ErrorBanner message={apiError} /> : null}
          {fieldError ? <ErrorBanner message={fieldError} /> : null}

          <AuthField
            label={isVi ? 'Mã xác nhận (OTP 6 số)' : '6-digit verification code'}
            value={otp}
            onChangeText={(v) => {
              setOtp(v.replace(/[^0-9]/g, '').slice(0, 6));
              if (fieldError) setFieldError(undefined);
            }}
            keyboardType="number-pad"
            maxLength={6}
            returnKeyType="next"
            onSubmitEditing={() => newPassRef.current?.focus()}
            placeholder="000000"
            helperText={
              isVi
                ? 'Mã có hiệu lực trong 15 phút (môi trường dev: xem mã tại server log).'
                : 'Valid for 15 minutes (in local dev, check API server logs).'
            }
          />

          <AuthField
            ref={newPassRef}
            label={isVi ? 'Mật khẩu mới' : 'New password'}
            value={newPassword}
            onChangeText={(v) => {
              setNewPassword(v);
              if (fieldError) setFieldError(undefined);
            }}
            secureTextEntry={!showPassword}
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => confirmPassRef.current?.focus()}
            placeholder={isVi ? 'Tối thiểu 8 ký tự' : 'At least 8 characters'}
            rightSlot={
              <AnimatedPressable
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={10}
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
          />

          <AuthField
            ref={confirmPassRef}
            label={isVi ? 'Xác nhận mật khẩu mới' : 'Confirm new password'}
            value={confirmPassword}
            onChangeText={(v) => {
              setConfirmPassword(v);
              if (fieldError) setFieldError(undefined);
            }}
            secureTextEntry={!showPassword}
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={handleResetPassword}
            placeholder={isVi ? 'Nhập lại mật khẩu mới' : 'Re-enter new password'}
          />

          <View style={authSharedStyles.ctaWrap}>
            <Button
              variant="brand"
              label={isVi ? 'Xác nhận đổi mật khẩu' : 'Reset password'}
              loading={resetPasswordMutation.isPending}
              onPress={handleResetPassword}
            />
          </View>

          <AnimatedPressable
            disabled={resendSeconds > 0 || requestOtpMutation.isPending}
            onPress={() => requestOtpMutation.mutate(email.trim().toLowerCase())}
            style={styles.retryLinkWrap}
          >
            <Text
              style={[
                styles.retryLink,
                {
                  color:
                    resendSeconds > 0 ? colors.textMuted : colors.brand,
                },
              ]}
            >
              {resendSeconds > 0
                ? isVi
                  ? `Gửi lại mã sau ${resendSeconds}s`
                  : `Resend code in ${resendSeconds}s`
                : isVi
                  ? 'Gửi lại mã xác nhận'
                  : 'Resend verification code'}
            </Text>
          </AnimatedPressable>
        </FadeInView>
      ) : (
        <FadeInView delay={40} style={authSharedStyles.formStack}>
          {apiError ? <ErrorBanner message={apiError} /> : null}
          <AuthField
            label={t.auth.email}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (fieldError) setFieldError(undefined);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="done"
            onSubmitEditing={handleRequestOtp}
            placeholder="ban@example.com"
            helperText={
              isVi
                ? 'Nhập email đã đăng ký Bookly để nhận mã xác nhận 6 số.'
                : 'Enter your registered Bookly email to receive a 6-digit code.'
            }
            error={fieldError}
          />

          <View style={authSharedStyles.ctaWrap}>
            <Button
              variant="brand"
              label={isVi ? 'Gửi mã xác nhận OTP' : 'Send verification code'}
              loading={requestOtpMutation.isPending}
              onPress={handleRequestOtp}
            />
          </View>
        </FadeInView>
      )}
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  successCard: {
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  successDesc: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
  },
  successActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  retryLinkWrap: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  retryLink: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
