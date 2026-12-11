import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../shared/components/Text';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeSlash } from '../../shared/components/Icons';
import { z } from 'zod';
import type { RootStackParamList } from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
import { ApiClientError } from '../../shared/api/httpClient';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { Button, ErrorBanner } from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  AuthField,
  type AuthFieldRef,
  AuthScreenShell,
  authSharedStyles,
} from './AuthFormPrimitives';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự'),
  email: z.string().trim().email('Email không hợp lệ'),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^\+?[0-9]{9,15}$/.test(v),
      'Số điện thoại gồm 9–15 chữ số',
    ),
  password: z
    .string()
    .min(8, 'Mật khẩu tối thiểu 8 ký tự')
    .regex(
      /^(?=.*[A-Za-z])(?=.*\d).+$/,
      'Mật khẩu cần có ít nhất 1 chữ và 1 số',
    ),
});

type RegisterFormValues = z.infer<typeof registerSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export function RegisterScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();
  const setSession = useAuthStore((s) => s.setSession);
  const emailRef = useRef<AuthFieldRef>(null);
  const phoneRef = useRef<AuthFieldRef>(null);
  const passwordRef = useRef<AuthFieldRef>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  });

  const registerMutation = useMutation({
    mutationFn: (values: RegisterFormValues) =>
      authApi.register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        ...(values.phone ? { phone: values.phone } : {}),
      }),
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

  const submitRegister = () => {
    void handleSubmit((values) => registerMutation.mutate(values))();
  };

  const errorMessage =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.error?.message;

  return (
    <AuthScreenShell
      compact
      title={t.auth.registerTitle}
      subtitle={t.auth.registerSub}
      onBack={() => navigation.goBack()}
      footer={
        <View style={authSharedStyles.footerRow}>
          <Text
            style={[authSharedStyles.footerText, { color: colors.textSecondary }]}
          >
            {t.auth.hasAccount}
          </Text>
          <AnimatedPressable
            onPress={() =>
              navigation.replace('Login', {
                returnToBookingConfirm: route.params?.returnToBookingConfirm,
              })
            }
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[authSharedStyles.footerLink, { color: colors.brand }]}>
              {t.auth.loginNow}
            </Text>
          </AnimatedPressable>
        </View>
      }
    >
      <FadeInView delay={40} style={authSharedStyles.formStack}>
        {errorMessage ? <ErrorBanner message={errorMessage} /> : null}

        <Controller
          control={control}
          name="fullName"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              label="Họ và tên"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              placeholder="Nguyễn Văn A"
              error={errors.fullName?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              ref={emailRef}
              label="Email"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
              placeholder="ban@example.com"
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              ref={phoneRef}
              label="Số điện thoại"
              labelRight={
                <Text style={authSharedStyles.optionalTag}>Không bắt buộc</Text>
              }
              value={value ?? ''}
              onBlur={onBlur}
              onChangeText={onChange}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              placeholder="0901234567"
              error={errors.phone?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              ref={passwordRef}
              label="Mật khẩu"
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
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={submitRegister}
              placeholder="Tối thiểu 8 ký tự gồm chữ & số"
              helperText="Mật khẩu cần tối thiểu 8 ký tự gồm cả chữ cái và chữ số."
              error={errors.password?.message}
            />
          )}
        />

        <View style={authSharedStyles.ctaWrap}>
          <Button
            variant="brand"
            label="Tạo tài khoản"
            loading={registerMutation.isPending}
            onPress={submitRegister}
          />
          <Text
            style={{
              fontSize: 12,
              lineHeight: 18,
              textAlign: 'center',
              color: colors.textMuted,
              marginTop: 12,
            }}
          >
            Bằng việc tạo tài khoản, bạn đồng ý với{' '}
            <Text
              style={{ color: colors.brand, fontWeight: '600' }}
              onPress={() =>
                navigation.navigate('LegalDocument', { type: 'terms' })
              }
            >
              Điều khoản sử dụng
            </Text>{' '}
            và{' '}
            <Text
              style={{ color: colors.brand, fontWeight: '600' }}
              onPress={() =>
                navigation.navigate('LegalDocument', { type: 'privacy' })
              }
            >
              Chính sách bảo mật
            </Text>{' '}
            của Bookly.
          </Text>
        </View>
      </FadeInView>
    </AuthScreenShell>
  );
}
