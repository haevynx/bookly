import React, { useEffect } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Call, Sms, User } from 'iconsax-react-nativejs';
import { z } from 'zod';
import type { RootStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../shared/api/httpClient';
import { usersApi } from '../../shared/api/usersApi';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import {
  Avatar,
  Button,
  Card,
  ErrorBanner,
  InputField,
  ScreenHeader,
  StickyFooterBar,
} from '../../shared/components/ui';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { colors, spacing } from '../../shared/theme/tokens';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự'),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^\+?[0-9]{9,15}$/.test(v),
      'Số điện thoại gồm 9–15 chữ số',
    ),
});

type ProfileFormValues = z.infer<typeof profileSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

export function EditProfileScreen({ navigation }: Props): React.JSX.Element {
  const queryClient = useQueryClient();
  const storedUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => usersApi.getMe(),
  });
  const activeUser = meQuery.data ?? storedUser;

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: activeUser?.fullName ?? '',
      phone: activeUser?.phone ?? '',
    },
  });

  useEffect(() => {
    if (activeUser) {
      reset({
        fullName: activeUser.fullName,
        phone: activeUser.phone ?? '',
      });
    }
  }, [activeUser, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      usersApi.updateMe({
        fullName: values.fullName,
        phone: values.phone ? values.phone : null,
      }),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.setQueryData(['me'], updated);
      Alert.alert('Đã lưu thay đổi', 'Hồ sơ cá nhân của bạn đã được cập nhật.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Chỉnh sửa hồ sơ"
        subtitle="Thông tin dùng khi đặt lịch tại cửa hàng"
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
          {activeUser ? (
            <FadeInView delay={0}>
              <View style={styles.avatarHeader}>
                <Avatar name={activeUser.fullName} size={76} />
                <Text style={styles.emailHint}>{activeUser.email}</Text>
              </View>
            </FadeInView>
          ) : null}

          <FadeInView delay={40}>
            <Card style={styles.card}>
              {updateMutation.error ? (
                <ErrorBanner
                  message={
                    updateMutation.error instanceof ApiClientError
                      ? updateMutation.error.message
                      : updateMutation.error.message
                  }
                />
              ) : null}

              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <InputField
                    label="Họ và tên"
                    leftIcon={
                      <User
                        size={17}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                    }
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.fullName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, onBlur, value } }) => (
                  <InputField
                    label="Số điện thoại"
                    leftIcon={
                      <Call
                        size={17}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                    }
                    value={value ?? ''}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    keyboardType="phone-pad"
                    placeholder="0901234567"
                    error={errors.phone?.message}
                  />
                )}
              />

              <InputField
                label="Email (không thể thay đổi)"
                leftIcon={
                  <Sms size={17} color={colors.textMuted} variant="Linear" />
                }
                value={activeUser?.email ?? ''}
                editable={false}
              />
            </Card>
          </FadeInView>
        </ScrollView>

        <StickyFooterBar>
          <Button
            variant="brand"
            label="Lưu thay đổi"
            loading={updateMutation.isPending}
            onPress={() => {
              void handleSubmit((values) => updateMutation.mutate(values))();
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
  container: { padding: spacing.md, gap: 18, paddingBottom: spacing.xl },
  avatarHeader: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  emailHint: {
    fontSize: 13.5,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  card: { gap: spacing.md },
});
