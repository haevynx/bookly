import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BooklyLogo } from '../../shared/components/BooklyLogo';
import { colors } from '../../shared/theme/tokens';

/**
 * Animated Apple-style Launch / Splash screen showcasing the bespoke Bookly Squircle Logo.
 */
export function SplashScreen(): React.JSX.Element {
  const reducedMotion = useReducedMotion();
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.82);
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const textOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const textTranslateY = useSharedValue(reducedMotion ? 0 : 8);

  useEffect(() => {
    if (reducedMotion) return;
    logoOpacity.value = withTiming(1, {
      duration: 380,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withSpring(1, { damping: 17, stiffness: 210 });
    textOpacity.value = withDelay(
      130,
      withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) }),
    );
    textTranslateY.value = withDelay(
      130,
      withTiming(0, { duration: 360, easing: Easing.out(Easing.cubic) }),
    );
  }, [logoOpacity, logoScale, reducedMotion, textOpacity, textTranslateY]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoWrap, logoStyle]}>
        <BooklyLogo size={88} variant="obsidian" />
      </Animated.View>

      <Animated.View style={[styles.textBlock, textStyle]}>
        <Text style={styles.wordmark}>Bookly</Text>
        <Text style={styles.tagline}>Barber Shop &amp; Hair Salon</Text>
      </Animated.View>

      <View style={styles.loaderWrap}>
        <ActivityIndicator size="small" color={colors.brand} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logoWrap: {
    marginBottom: 18,
  },
  textBlock: {
    alignItems: 'center',
    gap: 4,
  },
  wordmark: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 14.5,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  loaderWrap: {
    position: 'absolute',
    bottom: 64,
  },
});
