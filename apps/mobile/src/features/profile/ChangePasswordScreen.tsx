import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeSlash, Lock } from 'iconsax-react-nativejs';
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
  Card,
  ErrorBanner,
  InputField,
  ScreenHeader,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { colors, spacing } from '../../shared/theme/tokens';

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
  const clearSession = useAuthStore((s) => s.clearSession);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Đổi mật khẩu"
        subtitle="Bảo vệ tài khoản Bookly của bạn"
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
            <Card style={styles.card}>
              <Text style={styles.note}>
                Sau khi đổi mật khẩu thành công, hệ thống sẽ tự động đăng xuất
                các phiên đăng nhập cũ để đảm bảo an toàn.
              </Text>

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
                  <InputField
                    label="Mật khẩu hiện tại"
                    leftIcon={
                      <Lock
                        size={17}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                    }
                    rightIcon={
                      <AnimatedPressable
                        onPress={() => setShowCurrent((p) => !p)}
                        hitSlop={10}
                      >
                        {showCurrent ? (
                          <EyeSlash
                            size={18}
                            color={colors.textSecondary}
                            variant="Linear"
                          />
                        ) : (
                          <Eye
                            size={18}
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
                    placeholder="Nhập mật khẩu hiện tại"
                    error={errors.currentPassword?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="newPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <InputField
                    label="Mật khẩu mới"
                    leftIcon={
                      <Lock
                        size={17}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                    }
                    rightIcon={
                      <AnimatedPressable
                        onPress={() => setShowNew((p) => !p)}
                        hitSlop={10}
                      >
                        {showNew ? (
                          <EyeSlash
                            size={18}
                            color={colors.textSecondary}
                            variant="Linear"
                          />
                        ) : (
                          <Eye
                            size={18}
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
                    placeholder="Tối thiểu 8 ký tự gồm chữ & số"
                    error={errors.newPassword?.message}
                  />
                )}
              />
            </Card>
          </FadeInView>
        </ScrollView>

        <StickyFooterBar>
          <Button
            variant="brand"
            label="Cập nhật mật khẩu"
            loading={changePasswordMutation.isPending}
            onPress={() => {
              void handleSubmit((values) =>
                changePasswordMutation.mutate(values),
              )();
            }}
          />
        </StickyFooterBar>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  card: { gap: spacing.md },
  note: {
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
