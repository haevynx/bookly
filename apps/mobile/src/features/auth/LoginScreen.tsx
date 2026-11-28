import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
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
  Eye,
  EyeSlash,
  Lock,
  MagicStar,
  Sms,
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

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation, route }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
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

  const errorMessage =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.error?.message;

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
            <BooklyLogo size={68} variant="obsidian" />
            <Text style={authSharedStyles.title}>Chào mừng trở lại</Text>
            <Text style={authSharedStyles.subtitle}>
              Đăng nhập tài khoản Bookly để đặt lịch và theo dõi cuộc hẹn
            </Text>
          </FadeInView>

          {/* Apple Account Inset-Grouped Form */}
          <FadeInView delay={50} style={authSharedStyles.formStack}>
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}

            <AuthFormGroup>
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
                    placeholder="customer@bookly.vn"
                    error={errors.email?.message}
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
                    textContentType="password"
                    placeholder="Nhập mật khẩu của bạn"
                    error={errors.password?.message}
                    isLast
                  />
                )}
              />
            </AuthFormGroup>

            <AnimatedPressable
              style={styles.forgotWrap}
              onPress={() => navigation.navigate('ForgotPassword')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Quên mật khẩu"
            >
              <Text style={styles.forgotText}>Quên mật khẩu?</Text>
            </AnimatedPressable>

            <Button
              variant="brand"
              label="Đăng nhập"
              loading={loginMutation.isPending}
              onPress={() => {
                void handleSubmit((values) => loginMutation.mutate(values))();
              }}
            />

            {__DEV__ ? (
              <AnimatedPressable
                style={authSharedStyles.devChip}
                onPress={() => {
                  setValue('email', 'customer@bookly.vn');
                  setValue('password', 'Customer1234!');
                }}
                accessibilityRole="button"
                accessibilityLabel="Điền nhanh tài khoản khách mẫu"
              >
                <MagicStar size={14} color={colors.brand} variant="Bold" />
                <Text style={authSharedStyles.devChipText}>
                  Điền nhanh tài khoản mẫu (customer@bookly.vn)
                </Text>
              </AnimatedPressable>
            ) : null}
          </FadeInView>

          <View style={authSharedStyles.footerRow}>
            <Text style={authSharedStyles.footerText}>
              Chưa có tài khoản Bookly?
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
              <Text style={authSharedStyles.footerLink}>Đăng ký ngay</Text>
            </AnimatedPressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  forgotWrap: {
    alignSelf: 'flex-end',
    paddingHorizontal: 4,
    marginTop: -4,
  },
  forgotText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.brand,
  },
});
