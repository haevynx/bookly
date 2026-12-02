import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { Text } from '../../shared/components/Text';
import { Card, ScreenHeader } from '../../shared/components/ui';
import { useI18n } from '../../shared/i18n';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { spacing } from '../../shared/theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'LegalDocument'>;

interface LegalSection {
  heading: string;
  body: string;
}

const PRIVACY_VI: LegalSection[] = [
  {
    heading: '1. Dữ liệu chúng tôi thu thập',
    body: 'Bookly chỉ thu thập những thông tin cần thiết để đặt lịch và vận hành dịch vụ: họ tên, email, số điện thoại (tùy chọn), ảnh đại diện, lịch sử đặt lịch và tọa độ vị trí (khi bạn chủ động cấp quyền GPS để tìm cửa hàng gần nhất).',
  },
  {
    heading: '2. Mục đích sử dụng dữ liệu',
    body: 'Dữ liệu của bạn được dùng để xác nhận lịch hẹn với Barber Shop / Hair Salon, gửi nhắc lịch và thông báo danh sách chờ, tích tem khách hàng thân thiết và cải thiện độ ổn định ứng dụng thông qua báo cáo lỗi kỹ thuật.',
  },
  {
    heading: '3. Bảo mật & lưu trữ',
    body: 'Mật khẩu được mã hóa một chiều bằng Argon2id. Phiên đăng nhập sử dụng JWT ngắn hạn kèm Refresh Token lưu an toàn trong Keychain/Keystore của thiết bị. Chúng tôi không bán dữ liệu cá nhân cho bên thứ ba.',
  },
  {
    heading: '4. Quyền kiểm soát & xóa tài khoản',
    body: 'Bạn có toàn quyền chỉnh sửa hồ sơ, tắt quyền GPS bất kỳ lúc nào trong cài đặt thiết bị, hoặc xóa vĩnh viễn tài khoản ngay trong mục Cài đặt > Vùng nguy hiểm > Xóa tài khoản.',
  },
];

const PRIVACY_EN: LegalSection[] = [
  {
    heading: '1. Data We Collect',
    body: 'Bookly collects only the data required to deliver appointment booking: full name, email, optional phone number, profile photo, booking history, and approximate/GPS location when you explicitly grant location access.',
  },
  {
    heading: '2. How We Use Your Data',
    body: 'Your information is used to confirm bookings with Barber Shops & Hair Salons, send appointment reminders and waitlist alerts, track loyalty stamp cards, and diagnose application crashes.',
  },
  {
    heading: '3. Security & Storage',
    body: 'Passwords are hashed with Argon2id. Sessions use short-lived JWT access tokens and rotating refresh tokens stored securely in your device Keychain/Keystore. We never sell personal data.',
  },
  {
    heading: '4. Your Rights & Account Deletion',
    body: 'You may update your profile, revoke GPS permissions in device settings at any time, or permanently delete and anonymize your account directly under Settings > Danger Zone > Delete Account.',
  },
];

const TERMS_VI: LegalSection[] = [
  {
    heading: '1. Phạm vi dịch vụ Bookly',
    body: 'Bookly là nền tảng kết nối khách hàng với các Barber Shop và Hair Salon để xem dịch vụ, chọn chuyên viên, giữ chỗ theo khung giờ thực tế và quản lý lịch hẹn.',
  },
  {
    heading: '2. Thanh toán tại cửa hàng',
    body: 'Giá dịch vụ và mức giảm ưu đãi được hiển thị minh bạch trước khi xác nhận. Khách hàng thanh toán trực tiếp tại cửa hàng sau khi sử dụng dịch vụ.',
  },
  {
    heading: '3. Đổi lịch, hủy lịch & vắng mặt',
    body: 'Bạn có thể đổi hoặc hủy lịch hẹn trực tiếp trên ứng dụng trước giờ hẹn theo chính sách của từng cửa hàng. Vui lòng hủy sớm nếu có việc đột xuất để nhường khung giờ cho khách hàng khác.',
  },
  {
    heading: '4. Đánh giá trung thực & tài khoản',
    body: 'Chỉ lịch hẹn đã hoàn thành mới được gửi đánh giá nhằm đảm bảo tính xác thực. Người dùng chịu trách nhiệm bảo mật thông tin đăng nhập và không lạm dụng hệ thống đặt lịch.',
  },
];

const TERMS_EN: LegalSection[] = [
  {
    heading: '1. Scope of Bookly Services',
    body: 'Bookly connects customers with Barber Shops and Hair Salons to browse services, choose stylists, reserve real-time slots, and manage upcoming appointments.',
  },
  {
    heading: '2. Pay-at-Store Policy',
    body: 'Service pricing and voucher discounts are shown clearly before confirmation. Payment is settled directly at the store after your appointment.',
  },
  {
    heading: '3. Rescheduling, Cancellations & No-Shows',
    body: 'You can reschedule or cancel appointments in-app subject to each shop’s cancellation window. Please cancel early if plans change so waiting customers can take the slot.',
  },
  {
    heading: '4. Verified Reviews & Fair Use',
    body: 'Only completed bookings can submit reviews to guarantee authenticity. Users are responsible for safeguarding credentials and using the booking platform fairly.',
  },
];

export function LegalDocumentScreen({
  navigation,
  route,
}: Props): React.JSX.Element {
  const { colors } = useTheme();
  const { language } = useI18n();
  const isVi = language === 'vi';
  const isPrivacy = route.params.type === 'privacy';

  const title = isPrivacy
    ? isVi
      ? 'Chính sách bảo mật'
      : 'Privacy Policy'
    : isVi
      ? 'Điều khoản sử dụng'
      : 'Terms of Service';

  const subtitle = isVi
    ? 'Cập nhật lần cuối: 02/12/2026'
    : 'Last updated: Dec 02, 2026';

  const sections = isPrivacy
    ? isVi
      ? PRIVACY_VI
      : PRIVACY_EN
    : isVi
      ? TERMS_VI
      : TERMS_EN;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <FadeInView delay={0}>
          <Card style={styles.card}>
            {sections.map((sec) => (
              <View key={sec.heading} style={styles.section}>
                <Text style={[styles.heading, { color: colors.textPrimary }]}>
                  {sec.heading}
                </Text>
                <Text style={[styles.body, { color: colors.textSecondary }]}>
                  {sec.body}
                </Text>
              </View>
            ))}
          </Card>
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    gap: 18,
  },
  section: {
    gap: 6,
  },
  heading: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
  },
});
