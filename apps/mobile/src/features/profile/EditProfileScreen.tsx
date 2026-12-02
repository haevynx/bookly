import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import { Camera } from 'iconsax-react-nativejs';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { RootStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../shared/api/httpClient';
import { usersApi } from '../../shared/api/usersApi';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Avatar,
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
import { radii, shadows, spacing } from '../../shared/theme/tokens';
import {
  requestCameraPermission,
  requestPhotoLibraryPermission,
} from '../../shared/utils/permissions';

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
  const { colors } = useTheme();
  const { t } = useI18n();
  const storedUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const phoneRef = useRef<FormFieldRef>(null);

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
      Alert.alert(
        'Đã lưu thay đổi',
        'Hồ sơ cá nhân của bạn đã được cập nhật.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (dataUrl: string) => usersApi.uploadAvatar(dataUrl),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.setQueryData(['me'], updated);
    },
    onError: (err) => {
      Alert.alert('Không thể cập nhật ảnh đại diện', err.message);
    },
  });

  const removeAvatarMutation = useMutation({
    mutationFn: () => usersApi.removeAvatar(),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.setQueryData(['me'], updated);
    },
    onError: (err) => {
      Alert.alert('Không thể xóa ảnh đại diện', err.message);
    },
  });

  const handleImagePickerResult = (response: ImagePickerResponse) => {
    if (response.didCancel) return;
    if (response.errorCode) {
      Alert.alert(
        'Không thể mở ảnh',
        response.errorMessage ?? 'Vui lòng cấp quyền truy cập ảnh trong Cài đặt.',
      );
      return;
    }
    const asset = response.assets?.[0];
    if (!asset?.base64) {
      Alert.alert('Lỗi ảnh', 'Không đọc được dữ liệu ảnh đã chọn.');
      return;
    }
    const mime =
      asset.type === 'image/png' || asset.type === 'image/webp'
        ? asset.type
        : 'image/jpeg';
    uploadAvatarMutation.mutate(`data:${mime};base64,${asset.base64}`);
  };

  const handleChangeAvatarPress = () => {
    const pickerOptions = {
      mediaType: 'photo' as const,
      includeBase64: true,
      maxWidth: 512,
      maxHeight: 512,
      quality: 0.8 as const,
      selectionLimit: 1,
    };

    const actions: Array<{
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }> = [
      {
        text: 'Chọn từ thư viện ảnh',
        onPress: () => {
          void (async () => {
            const ok = await requestPhotoLibraryPermission();
            if (ok) {
              void launchImageLibrary(pickerOptions, handleImagePickerResult);
            }
          })();
        },
      },
      {
        text: 'Chụp ảnh mới',
        onPress: () => {
          void (async () => {
            const ok = await requestCameraPermission();
            if (ok) {
              void launchCamera(pickerOptions, handleImagePickerResult);
            }
          })();
        },
      },
    ];

    if (activeUser?.avatarUrl) {
      actions.push({
        text: 'Xóa ảnh đại diện',
        style: 'destructive',
        onPress: () => removeAvatarMutation.mutate(),
      });
    }

    actions.push({ text: 'Hủy', style: 'cancel' });
    Alert.alert('Ảnh đại diện', 'Chọn nguồn ảnh cho hồ sơ Bookly của bạn', actions);
  };

  const avatarBusy =
    uploadAvatarMutation.isPending || removeAvatarMutation.isPending;

  const submitProfile = () => {
    void handleSubmit((values) => updateMutation.mutate(values))();
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={t.profile.editProfile}
        subtitle={t.profile.editProfileSub}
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
              <View
                style={[
                  styles.identityBanner,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <AnimatedPressable
                  onPress={handleChangeAvatarPress}
                  disabled={avatarBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Đổi ảnh đại diện"
                  style={[
                    styles.avatarRing,
                    { borderColor: colors.brandSurface },
                  ]}
                >
                  <Avatar
                    name={activeUser.fullName}
                    uri={activeUser.avatarUrl}
                    size={58}
                  />
                  <View
                    style={[
                      styles.avatarCameraBadge,
                      {
                        backgroundColor: colors.brand,
                        borderColor: colors.surface,
                      },
                    ]}
                  >
                    {avatarBusy ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <Camera size={12} color={colors.white} variant="Bold" />
                    )}
                  </View>
                </AnimatedPressable>
                <View style={styles.identityMeta}>
                  <Text
                    style={[
                      styles.identityName,
                      { color: colors.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {activeUser.fullName}
                  </Text>
                  <Text
                    style={[
                      styles.identityEmail,
                      { color: colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {activeUser.email}
                  </Text>
                  <AnimatedPressable
                    onPress={handleChangeAvatarPress}
                    disabled={avatarBusy}
                  >
                    <Text style={[styles.changeAvatarLink, { color: colors.brand }]}>
                      {avatarBusy ? 'Đang tải ảnh...' : 'Chạm để đổi ảnh đại diện'}
                    </Text>
                  </AnimatedPressable>
                </View>
              </View>
            </FadeInView>
          ) : null}

          <FadeInView delay={40} style={styles.formStack}>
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
                <FormField
                  label={t.auth.fullName}
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  onSubmitEditing={() => phoneRef.current?.focus()}
                  placeholder={t.auth.fullName}
                  error={errors.fullName?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormField
                  ref={phoneRef}
                  label={t.auth.phone}
                  labelRight={
                    <Text
                      style={[styles.optionalTag, { color: colors.textMuted }]}
                    >
                      {t.common.optional}
                    </Text>
                  }
                  value={value ?? ''}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  returnKeyType="done"
                  onSubmitEditing={submitProfile}
                  placeholder="0901234567"
                  error={errors.phone?.message}
                />
              )}
            />

            <View style={styles.readonlyGroup}>
              <View style={styles.readonlyLabelRow}>
                <Text
                  style={[styles.readonlyLabel, { color: colors.textPrimary }]}
                >
                  {t.auth.email}
                </Text>
                <Text style={[styles.readonlyTag, { color: colors.textMuted }]}>
                  {t.common.fixed}
                </Text>
              </View>
              <View
                style={[
                  styles.readonlyBox,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.readonlyValue,
                    { color: colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {activeUser?.email ?? '—'}
                </Text>
              </View>
            </View>
          </FadeInView>
        </ScrollView>

        <StickyFooterBar>
          <Button
            variant="brand"
            label={t.common.save}
            loading={updateMutation.isPending}
            onPress={submitProfile}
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
    gap: 22,
  },
  identityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    ...shadows.card,
  },
  avatarRing: {
    padding: 3,
    borderRadius: radii.full,
    borderWidth: 1.5,
    position: 'relative',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeAvatarLink: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  identityMeta: {
    flex: 1,
    gap: 3,
  },
  identityName: {
    fontSize: 17.5,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  identityEmail: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  formStack: {
    gap: 18,
  },
  optionalTag: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  readonlyGroup: {
    gap: 7,
  },
  readonlyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readonlyLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  readonlyTag: {
    fontSize: 12,
    fontWeight: '600',
  },
  readonlyBox: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  readonlyValue: {
    fontSize: 15,
    fontWeight: '500',
  },
});
