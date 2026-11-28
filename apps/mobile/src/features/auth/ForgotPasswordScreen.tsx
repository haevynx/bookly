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
import { ArrowLeft2, Sms, TickCircle } from 'iconsax-react-nativejs';
import type { RootStackParamList } from '../../navigation/types';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { BooklyLogo } from '../../shared/components/BooklyLogo';
import { Button, Card, IconButton } from '../../shared/components/ui';
import { colors, radii } from '../../shared/theme/tokens';
import {
  AuthFormGroup,
  AuthFormRow,
  authSharedStyles,
} from './AuthFormPrimitives';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const [email, setEmail] = useState(route.params?.initialEmail ?? '');
  const [error, setError] = useState<string | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Vui lòng nhập địa chỉ email hợp lệ');
      return;
    }
    setError(undefined);
    setSubmitted(true);
  };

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
          <FadeInView delay={0} style={authSharedStyles.heroBlock}>
            <BooklyLogo size={64} variant="terracotta" />
            <Text style={authSharedStyles.title}>Khôi phục mật khẩu</Text>
            <Text style={authSharedStyles.subtitle}>
              Nhập email tài khoản Bookly để nhận hướng dẫn đặt lại mật khẩu
            </Text>
          </FadeInView>

          {submitted ? (
            <FadeInView delay={40}>
              <Card style={styles.successCard}>
                <View style={styles.iconCircle}>
                  <TickCircle size={32} color={colors.success} variant="Bold" />
                </View>
                <Text style={styles.successTitle}>Đã ghi nhận yêu cầu</Text>
                <Text style={styles.successDesc}>
                  Nếu tài khoản{' '}
                  <Text style={styles.boldEmail}>{email.trim()}</Text> tồn tại
                  trên hệ thống, hướng dẫn đặt lại mật khẩu sẽ được gửi qua
                  email hoặc bạn có thể liên hệ bộ phận hỗ trợ Bookly.
                </Text>
                <Button
                  variant="brand"
                  label="Quay lại đăng nhập"
                  onPress={() => navigation.goBack()}
                  style={styles.fullBtn}
                />
              </Card>
            </FadeInView>
          ) : (
            <FadeInView delay={40} style={authSharedStyles.formStack}>
              <AuthFormGroup>
                <AuthFormRow
                  label="Email tài khoản"
                  renderIcon={(focused) => (
                    <Sms
                      size={19}
                      color={focused ? colors.brand : colors.textMuted}
                      variant={focused ? 'Bold' : 'Linear'}
                    />
                  )}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (error) setError(undefined);
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  placeholder="customer@bookly.vn"
                  error={error}
                  isLast
                />
              </AuthFormGroup>

              <Button
                variant="brand"
                label="Gửi yêu cầu khôi phục"
                onPress={handleSubmit}
              />
            </FadeInView>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  successCard: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    backgroundColor: colors.successSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  successDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
  boldEmail: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fullBtn: {
    alignSelf: 'stretch',
    marginTop: 6,
  },
});
