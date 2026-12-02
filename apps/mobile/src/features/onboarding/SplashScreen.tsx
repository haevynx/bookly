import React, { useEffect } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BooklyLogo } from '../../shared/components/BooklyLogo';
import { colors } from '../../shared/theme/tokens';

/**
 * Editorial Warm-Obsidian Splash Screen aligned with Onboarding & Welcome:
 * Eliminates the jarring light-to-dark flash and dated spinner in favor of
 * subtle ambient warmth, crisp typography, and a calm breathing hairline bar.
 */
export function SplashScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const logoScale = useSharedValue(reducedMotion ? 1 : 0.86);
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const textOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const textTranslateY = useSharedValue(reducedMotion ? 0 : 10);
  const pulseOpacity = useSharedValue(reducedMotion ? 0.55 : 0.25);

  useEffect(() => {
    if (reducedMotion) return;

    logoOpacity.value = withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withSpring(1, { damping: 18, stiffness: 200 });

    textOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }),
    );
    textTranslateY.value = withDelay(
      140,
      withTiming(0, { duration: 380, easing: Easing.out(Easing.cubic) }),
    );

    pulseOpacity.value = withDelay(
      240,
      withRepeat(
        withSequence(
          withTiming(0.85, {
            duration: 900,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(0.28, {
            duration: 900,
            easing: Easing.inOut(Easing.ease),
          }),
        ),
        -1,
        false,
      ),
    );
  }, [
    logoOpacity,
    logoScale,
    pulseOpacity,
    reducedMotion,
    textOpacity,
    textTranslateY,
  ]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Subtle Warm Copper Editorial Ambient Glow */}
      <Svg
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="splashGlow" cx="50%" cy="44%" r="54%">
            <Stop offset="0%" stopColor="#C45732" stopOpacity="0.22" />
            <Stop offset="55%" stopColor="#AD4B22" stopOpacity="0.06" />
            <Stop offset="100%" stopColor="#121110" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#splashGlow)" />
      </Svg>

      <View style={styles.centerBlock}>
        <Animated.View style={[styles.logoWrap, logoStyle]}>
          <BooklyLogo size={88} variant="obsidian" />
        </Animated.View>

        <Animated.View style={[styles.textBlock, textStyle]}>
          <Text style={styles.wordmark}>Bookly</Text>
          <Text style={styles.tagline}>BARBER &amp; HAIR SALON</Text>
        </Animated.View>
      </View>

      {/* Calm Minimal Breathing Hairline (Replaces Dated Spinner) */}
      <View
        style={[
          styles.footerWrap,
          { bottom: Math.max(insets.bottom, 24) + 28 },
        ]}
        accessibilityLabel="Đang khởi động Bookly"
      >
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, pulseStyle]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121110',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  centerBlock: {
    alignItems: 'center',
    marginTop: -24,
  },
  logoWrap: {
    marginBottom: 22,
  },
  textBlock: {
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.56)',
    fontWeight: '600',
    letterSpacing: 2.4,
  },
  footerWrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  progressTrack: {
    width: 48,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.brandLight,
  },
});
