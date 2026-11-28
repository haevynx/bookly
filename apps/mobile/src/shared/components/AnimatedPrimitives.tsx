import React, { useEffect } from 'react';
import {
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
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
import { TickCircle } from 'iconsax-react-nativejs';
import { motionDuration } from '@bookly/design-tokens';
import { colors, radii, shadows, spacing } from '../theme/tokens';

const AnimatedNativePressable = Animated.createAnimatedComponent(Pressable);

interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  children: React.ReactNode;
}

/**
 * Single-node 120fps Reanimated v4 spring Pressable running on the native UI thread.
 * Layout styles (`flex: 1`, `%` widths, etc.) apply directly with zero wrapper collapse.
 */
export function AnimatedPressable({
  style,
  scaleTo = 0.975,
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: AnimatedPressableProps): React.JSX.Element {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn: PressableProps['onPressIn'] = (e) => {
    if (!disabled && !reducedMotion) {
      scale.value = withSpring(scaleTo, { damping: 24, stiffness: 440 });
    }
    onPressIn?.(e);
  };

  const handlePressOut: PressableProps['onPressOut'] = (e) => {
    if (!reducedMotion) {
      scale.value = withSpring(1, { damping: 20, stiffness: 360 });
    }
    onPressOut?.(e);
  };

  return (
    <AnimatedNativePressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle]}
      {...rest}
    >
      {children}
    </AnimatedNativePressable>
  );
}

/**
 * Restrained SwiftUI-style fade + gentle rise entry on the UI thread via Reanimated v4.
 */
export function FadeInView({
  children,
  delay = 0,
  offsetY = 6,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : offsetY);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    opacity.value = withDelay(
      delay,
      withTiming(1, {
        duration: motionDuration.standard,
        easing: Easing.out(Easing.cubic),
      }),
    );
    translateY.value = withDelay(
      delay,
      withTiming(0, {
        duration: motionDuration.standard,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [delay, opacity, reducedMotion, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
  );
}

/**
 * Smooth Reanimated v4 skeleton shimmer placeholder.
 */
export function SkeletonBox({
  height,
  width = '100%',
  radius = radii.sm,
  style,
}: {
  height: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 0.6;
      return;
    }
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 750 }),
        withTiming(0.4, { duration: 750 }),
      ),
      -1,
      false,
    );
  }, [opacity, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          height,
          width,
          borderRadius: radius,
          backgroundColor: colors.surfaceMuted,
        },
        style,
        animatedStyle,
      ]}
    />
  );
}

const BOOKING_STEPS = ['Dịch vụ', 'Chuyên viên', 'Ngày & Giờ'] as const;

/**
 * Apple SwiftUI Capsule Step Pill Track:
 * Replaces clunky lines with a single soft segmented pill track where
 * the active step floats cleanly as a white capsule and completed steps show a crisp check.
 */
export function BookingStepProgress({
  currentStep,
}: {
  currentStep: 1 | 2 | 3;
}): React.JSX.Element {
  return (
    <View style={stepStyles.outer} accessibilityRole="progressbar">
      <View style={stepStyles.track}>
        {BOOKING_STEPS.map((label, idx) => {
          const stepNumber = idx + 1;
          const done = stepNumber < currentStep;
          const active = stepNumber === currentStep;
          return (
            <View
              key={label}
              style={[stepStyles.pill, active && stepStyles.pillActive]}
            >
              {done ? (
                <TickCircle size={14} color={colors.brand} variant="Bold" />
              ) : active ? (
                <View style={stepStyles.activeDot} />
              ) : null}
              <Text
                style={[
                  stepStyles.label,
                  done && stepStyles.labelDone,
                  active && stepStyles.labelActive,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const stepStyles = StyleSheet.create({
  outer: {
    paddingHorizontal: spacing.md,
    paddingTop: 2,
    paddingBottom: 12,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.segmentTrack,
    borderRadius: radii.full,
    padding: 3,
    gap: 2,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: radii.full,
  },
  pillActive: {
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brand,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textMuted,
  },
  labelDone: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  labelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
