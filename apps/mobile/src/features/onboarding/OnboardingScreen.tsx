import React, { useRef, useState } from 'react';
import {
  Dimensions,
  type FlatList,
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import {
  ArrowRight,
  CalendarTick,
  Clock,
  Flash,
  Location,
  Notification,
  TickCircle,
} from '../../shared/components/Icons';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { RootStackParamList } from '../../navigation/types';
import { AnimatedPressable } from '../../shared/components/AnimatedPrimitives';
import { BooklyWordmark } from '../../shared/components/BooklyLogo';
import { GlassSurface } from '../../shared/components/GlassSurface';
import { Button } from '../../shared/components/ui';
import { useAppStore } from '../../shared/store/useAppStore';
import { useAuthStore } from '../../shared/store/useAuthStore';
import { colors, radii, spacing } from '../../shared/theme/tokens';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface OnboardingSlide {
  id: 'discover' | 'realtime' | 'manage';
  eyebrow: string;
  title: string;
  description: string;
  imageUri: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'discover',
    eyebrow: 'KHÁM PHÁ CHỌN LỌC',
    title: 'Tìm Barber & Salon hợp gu quanh bạn',
    description:
      'Bảng giá minh bạch, không gian thực tế và đội ngũ chuyên viên chuẩn chỉnh ngay trong tầm tay.',
    imageUri:
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'realtime',
    eyebrow: 'KHUNG GIỜ THỜI GIAN THỰC',
    title: 'Chọn thợ quen & giữ chỗ trong 30 giây',
    description:
      'Xem lịch trống cập nhật trực tiếp theo từng chuyên viên — đến là cắt, không cần ngồi chờ.',
    imageUri:
      'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 'manage',
    eyebrow: 'CHỦ ĐỘNG & LINH HOẠT',
    title: 'Đổi giờ, hủy lịch & nhận nhắc hẹn tức thì',
    description:
      'Không cần đặt cọc trước. Thanh toán tại cửa hàng và quản lý mọi lịch hẹn gọn gàng trên điện thoại.',
    imageUri:
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1200&q=85',
  },
];

/**
 * 120fps Reanimated morphing page indicator dot inside an Apple Liquid Glass capsule.
 */
function AnimatedPageDot({
  index,
  scrollX,
  selected,
  onPress,
}: {
  index: number;
  scrollX: SharedValue<number>;
  selected: boolean;
  onPress: () => void;
}) {
  const inputRange = [
    (index - 1) * SCREEN_WIDTH,
    index * SCREEN_WIDTH,
    (index + 1) * SCREEN_WIDTH,
  ];

  const animatedStyle = useAnimatedStyle(() => {
    const width = interpolate(
      scrollX.value,
      inputRange,
      [6, 22, 6],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [0.42, 1, 0.42],
      Extrapolation.CLAMP,
    );
    const backgroundColor = interpolateColor(scrollX.value, inputRange, [
      'rgba(255, 255, 255, 0.45)',
      colors.brandLight,
      'rgba(255, 255, 255, 0.45)',
    ]);

    return { width, opacity, backgroundColor };
  });

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`Trang ${index + 1} trên ${SLIDES.length}`}
    >
      <Animated.View style={[styles.dot, animatedStyle]} />
    </Pressable>
  );
}

function SlideGlassPreview({ id }: { id: OnboardingSlide['id'] }) {
  if (id === 'discover') {
    return (
      <GlassSurface
        effect="regular"
        fallbackTone="dark"
        tintColor="rgba(22, 21, 20, 0.44)"
        style={styles.previewCard}
      >
        <View style={styles.previewTopRow}>
          <View style={styles.previewBadge}>
            <Flash size={12} color={colors.white} variant="Bold" />
            <Text style={styles.previewBadgeText}>Xác nhận ngay</Text>
          </View>
          <Text style={styles.previewMetaText}>Barber Shop</Text>
        </View>
        <Text style={styles.previewTitle}>Classic Saigon Barber</Text>
        <View style={styles.previewSubRow}>
          <Location size={13} color={colors.brandLight} variant="Bold" />
          <Text style={styles.previewSubText}>
            Quận 1 &amp; Quận 7 · Giá chỉ từ 50.000đ
          </Text>
        </View>
      </GlassSurface>
    );
  }

  if (id === 'realtime') {
    return (
      <GlassSurface
        effect="regular"
        fallbackTone="dark"
        tintColor="rgba(22, 21, 20, 0.44)"
        style={styles.previewCard}
      >
        <View style={styles.previewTopRow}>
          <View style={styles.previewSubRow}>
            <Clock size={14} color={colors.brandLight} variant="Bold" />
            <Text style={styles.previewLabel}>Khung giờ trống hôm nay</Text>
          </View>
          <Text style={styles.previewMetaText}>2 thợ trống</Text>
        </View>
        <View style={styles.slotPreviewRow}>
          {['10:00', '10:30', '11:00', '14:15'].map((t, i) => (
            <View
              key={t}
              style={[
                styles.slotPreviewPill,
                i === 1 && styles.slotPreviewPillActive,
              ]}
            >
              <Text
                style={[
                  styles.slotPreviewText,
                  i === 1 && styles.slotPreviewTextActive,
                ]}
              >
                {t}
              </Text>
            </View>
          ))}
        </View>
      </GlassSurface>
    );
  }

  return (
    <GlassSurface
      effect="regular"
      fallbackTone="dark"
      tintColor="rgba(22, 21, 20, 0.44)"
      style={styles.previewCard}
    >
      <View style={styles.notifPreviewRow}>
        <View style={styles.notifIconCircle}>
          <CalendarTick size={18} color={colors.white} variant="Bold" />
        </View>
        <View style={styles.notifTextCol}>
          <View style={styles.previewTopRow}>
            <Text style={styles.previewLabel}>Lịch hẹn đã xác nhận</Text>
            <TickCircle size={15} color="#4ADE80" variant="Bold" />
          </View>
          <Text style={styles.previewSubText}>
            Skin Fade · 10:30 hôm nay · Nhắc trước 30 phút
          </Text>
        </View>
      </View>
      <View style={styles.previewSubRow}>
        <Notification size={13} color={colors.brandLight} variant="Bold" />
        <Text style={styles.previewMetaText}>
          Đổi hoặc hủy lịch miễn phí trước 120 phút
        </Text>
      </View>
    </GlassSurface>
  );
}

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

export function OnboardingScreen({ navigation }: Props): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<OnboardingSlide>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollX = useSharedValue(0);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const authStatus = useAuthStore((s) => s.status);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const finishOnboarding = () => {
    completeOnboarding();
    if (authStatus === 'authenticated') {
      navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
    } else {
      navigation.replace('Welcome');
    }
  };

  const scrollToSlide = (idx: number) => {
    flatListRef.current?.scrollToIndex({
      index: idx,
      animated: true,
    });
    setActiveIndex(idx);
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      scrollToSlide(activeIndex + 1);
    } else {
      finishOnboarding();
    }
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setActiveIndex(idx);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Top Floating Brand + Liquid Glass Skip */}
      <View style={[styles.topBar, { top: insets.top + 10 }]}>
        <BooklyWordmark size={34} tone="light" variant="obsidian" />
        <AnimatedPressable
          onPress={finishOnboarding}
          accessibilityRole="button"
          accessibilityLabel="Bỏ qua giới thiệu"
        >
          <GlassSurface
            interactive
            effect="regular"
            fallbackTone="dark"
            tintColor="rgba(22, 21, 20, 0.36)"
            style={styles.skipPill}
          >
            <Text style={styles.skipText}>Bỏ qua</Text>
          </GlassSurface>
        </AnimatedPressable>
      </View>

      {/* Full-Screen Editorial Slides */}
      <Animated.FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        bounces={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Image
              source={{ uri: item.imageUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
            <Svg
              width="100%"
              height="100%"
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Defs>
                <LinearGradient
                  id={`scrim_${item.id}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <Stop offset="0%" stopColor="#121110" stopOpacity="0.46" />
                  <Stop offset="34%" stopColor="#121110" stopOpacity="0.16" />
                  <Stop offset="62%" stopColor="#121110" stopOpacity="0.76" />
                  <Stop offset="84%" stopColor="#121110" stopOpacity="0.96" />
                  <Stop offset="100%" stopColor="#121110" stopOpacity="1" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill={`url(#scrim_${item.id})`}
              />
            </Svg>

            <View
              style={[
                styles.slideContent,
                { paddingBottom: Math.max(insets.bottom, 20) + 134 },
              ]}
            >
              <SlideGlassPreview id={item.id} />

              <View style={styles.copyBlock}>
                <Text style={styles.eyebrow}>{item.eyebrow}</Text>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.description}>{item.description}</Text>
              </View>
            </View>
          </View>
        )}
      />

      {/* Pinned Bottom Controls with Apple Liquid Glass PageControl */}
      <View
        style={[
          styles.bottomControls,
          { paddingBottom: Math.max(insets.bottom, 20) + 8 },
        ]}
      >
        <GlassSurface
          effect="regular"
          fallbackTone="dark"
          tintColor="rgba(255, 255, 255, 0.08)"
          style={styles.pageControlCapsule}
        >
          <View style={styles.dots} accessibilityRole="tablist">
            {SLIDES.map((s, idx) => (
              <AnimatedPageDot
                key={s.id}
                index={idx}
                scrollX={scrollX}
                selected={idx === activeIndex}
                onPress={() => scrollToSlide(idx)}
              />
            ))}
          </View>
        </GlassSurface>

        <Button
          variant="brand"
          label={activeIndex === SLIDES.length - 1 ? 'Bắt đầu ngay' : 'Tiếp tục'}
          rightIcon={
            <ArrowRight size={18} color={colors.white} variant="Linear" />
          }
          onPress={handleNext}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121110',
  },
  topBar: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipPill: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: radii.full,
  },
  skipText: {
    color: colors.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
  slide: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'flex-end',
  },
  slideContent: {
    paddingHorizontal: spacing.lg,
    gap: 24,
  },
  previewCard: {
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.brand,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  previewBadgeText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  previewMetaText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 12,
    fontWeight: '500',
  },
  previewTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  previewLabel: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  previewSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewSubText: {
    color: 'rgba(255, 255, 255, 0.84)',
    fontSize: 12.5,
    fontWeight: '500',
  },
  slotPreviewRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slotPreviewPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
  },
  slotPreviewPillActive: {
    backgroundColor: colors.brand,
  },
  slotPreviewText: {
    color: 'rgba(255, 255, 255, 0.86)',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  slotPreviewTextActive: {
    color: colors.white,
  },
  notifPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  notifIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTextCol: {
    flex: 1,
    gap: 3,
  },
  copyBlock: {
    gap: 8,
  },
  eyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: colors.brandLight,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.6,
    lineHeight: 36,
  },
  description: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.78)',
    lineHeight: 22,
  },
  bottomControls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    gap: 16,
  },
  pageControlCapsule: {
    alignSelf: 'center',
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
});
