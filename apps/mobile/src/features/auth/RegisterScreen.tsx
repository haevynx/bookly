import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft2,
  Call,
  Eye,
  EyeSlash,
  Lock,
  Sms,
  User,
} from 'iconsax-react-nativejs';
import { z } from 'zod';
import type { RootStackParamList } from '../../navigation/types';
import { authApi } from '../../shared/api/authApi';
import { ApiClientError } from '../../shared/api/httpClient';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { BooklyLogo } from '../../shared/components/BooklyLogo';
import { Button, ErrorBanner, IconButton } from '../../shared/components/ui';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { colors } from '../../shared/theme/tokens';
import {
  AuthFormGroup,
  AuthFormRow,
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
  const setSession = useAuthStore((s) => s.setSession);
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

  const errorMessage =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.error?.message;

  return (
    <SafeAreaView style={authSharedStyles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <View style={authSharedStyles.topBar}>
        <IconButton
          useGlass
          tone="light"
          onPress={() => navigation.goBack()}
          accessibilityLabel="Quay lại"
        >
          <ArrowLeft2 size={20} color={colors.textPrimary} variant="Linear" />
        </IconButton>
      </View>

      <KeyboardAvoidingView
        style={authSharedStyles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={authSharedStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Apple Brand Hero */}
          <FadeInView delay={0} style={authSharedStyles.heroBlock}>
            <BooklyLogo size={64} variant="obsidian" />
            <Text style={authSharedStyles.title}>Tạo tài khoản</Text>
            <Text style={authSharedStyles.subtitle}>
              Đặt lịch cắt tóc &amp; chăm sóc tóc nhanh chóng tại Bookly
            </Text>
          </FadeInView>

          {/* Apple Account Inset-Grouped Form */}
          <FadeInView delay={50} style={authSharedStyles.formStack}>
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}

            <AuthFormGroup>
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthFormRow
                    label="Họ và tên"
                    renderIcon={(focused) => (
                      <User
                        size={19}
                        color={focused ? colors.brand : colors.textMuted}
                        variant={focused ? 'Bold' : 'Linear'}
                      />
                    )}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    textContentType="name"
                    placeholder="Nguyễn Văn A"
                    error={errors.fullName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthFormRow
                    label="Email"
                    renderIcon={(focused) => (
                      <Sms
                        size={19}
                        color={focused ? colors.brand : colors.textMuted}
                        variant={focused ? 'Bold' : 'Linear'}
                      />
                    )}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoCorrect={false}
                    textContentType="emailAddress"
                    placeholder="ban@example.com"
                    error={errors.email?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthFormRow
                    label="Số điện thoại (tùy chọn)"
                    renderIcon={(focused) => (
                      <Call
                        size={19}
                        color={focused ? colors.brand : colors.textMuted}
                        variant={focused ? 'Bold' : 'Linear'}
                      />
                    )}
                    value={value ?? ''}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                    placeholder="0901234567"
                    error={errors.phone?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthFormRow
                    label="Mật khẩu"
                    renderIcon={(focused) => (
                      <Lock
                        size={19}
                        color={focused ? colors.brand : colors.textMuted}
                        variant={focused ? 'Bold' : 'Linear'}
                      />
                    )}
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
                    textContentType="newPassword"
                    placeholder="Tối thiểu 8 ký tự gồm chữ & số"
                    error={errors.password?.message}
                    isLast
                  />
                )}
              />
            </AuthFormGroup>

            <Button
              variant="brand"
              label="Tạo tài khoản"
              loading={registerMutation.isPending}
              onPress={() => {
                void handleSubmit((values) => registerMutation.mutate(values))();
              }}
            />
          </FadeInView>

          <View style={authSharedStyles.footerRow}>
            <Text style={authSharedStyles.footerText}>
              Đã có tài khoản Bookly?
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
              <Text style={authSharedStyles.footerLink}>Đăng nhập</Text>
            </AnimatedPressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
