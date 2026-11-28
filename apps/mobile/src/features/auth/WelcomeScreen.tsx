import React from 'react';
import { Image, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Clock,
  Flash,
  LoginCurve,
  ShieldTick,
  User,
} from 'iconsax-react-nativejs';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { RootStackParamList } from '../../navigation/types';
import {
  AnimatedPressable,
  FadeInView,
} from '../../shared/components/AnimatedPrimitives';
import { BooklyLogo } from '../../shared/components/BooklyLogo';
import { GlassSurface } from '../../shared/components/GlassSurface';
import { Button } from '../../shared/components/ui';
import { colors, radii, spacing } from '../../shared/theme/tokens';

const WELCOME_COVER =
  'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=1200&q=85';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props): React.JSX.Element {
  const insets = useSafeAreaInsets();

  const enterAsGuest = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'CustomerTabs' }],
    });
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Full-Screen Atmospheric Backdrop */}
      <Image
        source={{ uri: WELCOME_COVER }}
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
          <LinearGradient id="welcomeScrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#121110" stopOpacity="0.45" />
            <Stop offset="36%" stopColor="#121110" stopOpacity="0.58" />
            <Stop offset="68%" stopColor="#121110" stopOpacity="0.92" />
            <Stop offset="100%" stopColor="#121110" stopOpacity="0.99" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#welcomeScrim)" />
      </Svg>

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + 36,
            paddingBottom: Math.max(insets.bottom, 20) + 12,
          },
        ]}
      >
        {/* Top-Center Bespoke Apple Logo Lockup */}
        <FadeInView delay={0} style={styles.brandCenter}>
          <BooklyLogo size={82} variant="obsidian" />
          <Text style={styles.wordmark}>Bookly</Text>
          <Text style={styles.subBrand}>Barber Shop &amp; Hair Salon</Text>
        </FadeInView>

        {/* Bottom Editorial Pitch + Liquid Glass Action Dock */}
        <View style={styles.bottomSection}>
          <FadeInView delay={70} style={styles.pitchBlock}>
            <Text style={styles.headline}>
              Lịch hẹn làm đẹp, nhẹ nhàng đúng giờ
            </Text>
            <Text style={styles.pitchDesc}>
              Đặt lịch tức thì tại các Barber Shop &amp; Hair Salon uy tín, theo
              dõi chuyên viên yêu thích và nhận nhắc hẹn tự động.
            </Text>

            {/* Three Subtle Liquid Glass Trust Pillars */}
            <View style={styles.pillarRow}>
              <GlassSurface
                effect="regular"
                fallbackTone="dark"
                tintColor="rgba(255, 255, 255, 0.08)"
                style={styles.pillar}
              >
                <Clock size={13} color={colors.brandLight} variant="Bold" />
                <Text style={styles.pillarText}>Đặt 30 giây</Text>
              </GlassSurface>
              <GlassSurface
                effect="regular"
                fallbackTone="dark"
                tintColor="rgba(255, 255, 255, 0.08)"
                style={styles.pillar}
              >
                <ShieldTick size={13} color={colors.brandLight} variant="Bold" />
                <Text style={styles.pillarText}>Không cần cọc</Text>
              </GlassSurface>
              <GlassSurface
                effect="regular"
                fallbackTone="dark"
                tintColor="rgba(255, 255, 255, 0.08)"
                style={styles.pillar}
              >
                <Flash size={13} color={colors.brandLight} variant="Bold" />
                <Text style={styles.pillarText}>Xác nhận ngay</Text>
              </GlassSurface>
            </View>
          </FadeInView>

          <FadeInView delay={130} style={styles.actions}>
            <Button
              variant="brand"
              label="Đăng nhập"
              leftIcon={
                <LoginCurve size={18} color={colors.white} variant="Linear" />
              }
              onPress={() => navigation.navigate('Login')}
            />

            <AnimatedPressable
              onPress={() => navigation.navigate('Register')}
              accessibilityRole="button"
              accessibilityLabel="Tạo tài khoản mới"
            >
              <GlassSurface
                interactive
                effect="regular"
                fallbackTone="dark"
                tintColor="rgba(255, 255, 255, 0.14)"
                style={styles.glassSecondaryBtn}
              >
                <User size={18} color={colors.white} variant="Linear" />
                <Text style={styles.glassSecondaryText}>Tạo tài khoản mới</Text>
              </GlassSurface>
            </AnimatedPressable>

            <AnimatedPressable
              style={styles.guestBtn}
              onPress={enterAsGuest}
              accessibilityRole="button"
              accessibilityLabel="Khám phá không cần đăng nhập"
            >
              <Text style={styles.guestText}>Khám phá không cần đăng nhập</Text>
            </AnimatedPressable>
          </FadeInView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121110',
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'space-between',
  },
  brandCenter: {
    alignItems: 'center',
    gap: 8,
    marginTop: 28,
  },
  wordmark: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.7,
    marginTop: 4,
  },
  subBrand: {
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.72)',
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  bottomSection: {
    gap: 24,
  },
  pitchBlock: {
    gap: 10,
  },
  headline: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.6,
    lineHeight: 36,
  },
  pitchDesc: {
    fontSize: 14.5,
    color: 'rgba(255, 255, 255, 0.76)',
    lineHeight: 21,
  },
  pillarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  pillar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radii.full,
  },
  pillarText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 12,
    fontWeight: '600',
  },
  actions: {
    gap: 11,
  },
  glassSecondaryBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  glassSecondaryText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  guestBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  guestText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.78)',
  },
});
