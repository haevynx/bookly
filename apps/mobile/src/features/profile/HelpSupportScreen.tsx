import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowRight2, Call, Sms } from '../../shared/components/Icons';
import type { RootStackParamList } from '../../navigation/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import {
  Card,
  ScreenHeader,
  SectionLabel,
  SettingsRow,
} from '../../shared/components/ui';
import {
  type AppColorPalette,
  useTheme,
} from '../../shared/theme/ThemeProvider';
import { HAIRLINE, spacing } from '../../shared/theme/tokens';

const FAQS = [
  {
    id: 'cancel',
    question: 'Tôi có thể đổi hoặc hủy lịch hẹn miễn phí không?',
    answer:
      'Bạn có thể đổi khung giờ hoặc hủy lịch hoàn toàn miễn phí trước hạn quy định của từng chi nhánh (thường là 120 phút trước giờ hẹn) ngay trong mục Lịch hẹn.',
  },
  {
    id: 'payment',
    question: 'Tôi có cần đặt cọc trước khi đặt lịch không?',
    answer:
      'Không cần đặt cọc. Bạn chỉ cần giữ chỗ trên Bookly và thanh toán trực tiếp tại cửa hàng sau khi sử dụng dịch vụ.',
  },
  {
    id: 'confirm',
    question: 'Lịch hẹn "Xác nhận ngay" khác gì với "Chờ duyệt"?',
    answer:
      'Các chi nhánh bật chế độ Xác nhận ngay sẽ tự động xác nhận khung giờ ngay khi bạn đặt. Với chi nhánh Chờ duyệt, quản lý cửa hàng sẽ xác nhận và gửi thông báo tới bạn trong thời gian sớm nhất.',
  },
  {
    id: 'staff',
    question: 'Chọn "Bất kỳ chuyên viên nào" hoạt động ra sao?',
    answer:
      'Hệ thống sẽ tự động kiểm tra lịch làm việc thời gian thực của tất cả chuyên viên thực hiện được combo dịch vụ bạn chọn, hiển thị nhiều khung giờ trống nhất và phân bổ thợ phù hợp.',
  },
] as const;

type Props = NativeStackScreenProps<RootStackParamList, 'HelpSupport'>;

export function HelpSupportScreen({ navigation }: Props): React.JSX.Element {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [openId, setOpenId] = useState<string | null>(FAQS[0].id);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="Trợ giúp & Hỗ trợ"
        subtitle="Câu hỏi thường gặp & kênh liên hệ Bookly"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SectionLabel title="Câu hỏi thường gặp" />
        <FadeInView delay={0}>
          <Card style={styles.groupedCard}>
            {FAQS.map((item, idx) => {
              const expanded = openId === item.id;
              return (
                <AnimatedPressable
                  key={item.id}
                  scaleTo={0.99}
                  onPress={() => setOpenId(expanded ? null : item.id)}
                  style={[
                    styles.faqRow,
                    idx < FAQS.length - 1 && styles.faqBorder,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                >
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQuestion}>{item.question}</Text>
                    <View
                      style={expanded ? styles.chevronExpanded : undefined}
                    >
                      <ArrowRight2
                        size={16}
                        color={colors.textMuted}
                        variant="Linear"
                      />
                    </View>
                  </View>
                  {expanded ? (
                    <Text style={styles.faqAnswer}>{item.answer}</Text>
                  ) : null}
                </AnimatedPressable>
              );
            })}
          </Card>
        </FadeInView>

        <SectionLabel title="Liên hệ đội ngũ Bookly" />
        <FadeInView delay={50}>
          <Card style={styles.groupedCard}>
            <SettingsRow
              icon={<Call size={18} color={colors.brand} variant="Bulk" />}
              iconBg={colors.brandSurface}
              title="Tổng đài hỗ trợ"
              subtitle="08:00 – 21:00 mỗi ngày"
              value="1900 636 888"
            />
            <SettingsRow
              icon={<Sms size={18} color={colors.secondary} variant="Bulk" />}
              iconBg={colors.secondarySurface}
              title="Email hỗ trợ"
              subtitle="Phản hồi trong vòng 24 giờ"
              value="support@bookly.vn"
              isLast
            />
          </Card>
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColorPalette) =>
  StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, gap: 14, paddingBottom: spacing.xl },
  groupedCard: {
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  faqRow: {
    paddingVertical: 14,
    gap: 8,
  },
  faqBorder: {
    borderBottomWidth: HAIRLINE,
    borderBottomColor: colors.separator,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 21,
  },
  chevronExpanded: {
    transform: [{ rotate: '90deg' }],
  },
  faqAnswer: {
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
