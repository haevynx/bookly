import React from 'react';
import { Image, StatusBar, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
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
            <Stop offset="0%" stopColor="#121110" stopOpacity="0.46" />
            <Stop offset="36%" stopColor="#121110" stopOpacity="0.58" />
            <Stop offset="66%" stopColor="#121110" stopOpacity="0.93" />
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
        {/* Top-Center Bespoke Apple Emblem Lockup */}
        <FadeInView delay={0} style={styles.brandCenter}>
          <BooklyLogo size={80} variant="obsidian" />
          <Text style={styles.wordmark}>Bookly</Text>
          <Text style={styles.subBrand}>BARBER &amp; HAIR SALON</Text>
        </FadeInView>

        {/* Bottom Editorial Pitch + Clean Action Dock */}
        <View style={styles.bottomSection}>
          <FadeInView delay={70} style={styles.pitchBlock}>
            <Text style={styles.headline}>
              Lịch hẹn làm đẹp, nhẹ nhàng đúng giờ
            </Text>
            <Text style={styles.pitchDesc}>
              Đặt lịch tức thì tại các Barber Shop &amp; Hair Salon uy tín, theo
              dõi chuyên viên yêu thích và nhận nhắc hẹn tự động.
            </Text>
            <Text style={styles.metaLine}>
              Đặt 30 giây · Không cần cọc · Xác nhận ngay
            </Text>
          </FadeInView>

          <FadeInView delay={130} style={styles.actions}>
            <Button
              variant="brand"
              label="Đăng nhập"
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
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.60)',
    fontWeight: '600',
    letterSpacing: 2.2,
  },
  bottomSection: {
    gap: 26,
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
  metaLine: {
    marginTop: 4,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.brandLight,
    letterSpacing: 0.2,
  },
  actions: {
    gap: 12,
  },
  glassSecondaryBtn: {
    minHeight: 50,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  glassSecondaryText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  guestBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  guestText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.76)',
  },
});
