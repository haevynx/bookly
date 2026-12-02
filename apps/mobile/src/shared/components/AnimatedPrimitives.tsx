import React, { useEffect } from 'react';
import {
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from './Text';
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
import { radii, spacing } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';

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
  const { colors } = useTheme();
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
 * Refined Linear Booking Stepper (Stripe / Airbnb / Apple Checkout language):
 * Uses 3 crisp proportional progress bars with subtle step metadata underneath,
 * visually distinct from interactive SegmentedControls.
 */
export function BookingStepProgress({
  currentStep,
}: {
  currentStep: 1 | 2 | 3;
}): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <View
      style={stepStyles.outer}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: 3, now: currentStep }}
      accessibilityLabel={`Bước ${currentStep} trên 3: ${BOOKING_STEPS[currentStep - 1]}`}
    >
      <View style={stepStyles.barsRow}>
        {BOOKING_STEPS.map((label, idx) => {
          const stepNumber = idx + 1;
          const done = stepNumber < currentStep;
          const active = stepNumber === currentStep;
          return (
            <View key={label} style={stepStyles.stepCol}>
              <View
                style={[
                  stepStyles.barTrack,
                  {
                    backgroundColor:
                      done || active ? colors.brand : colors.border,
                  },
                ]}
              />
              <View style={stepStyles.labelRow}>
                {done ? (
                  <TickCircle size={13} color={colors.brand} variant="Bold" />
                ) : (
                  <View
                    style={[
                      stepStyles.stepNumBadge,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        stepStyles.stepNumText,
                        {
                          color: active
                            ? colors.primaryForeground
                            : colors.textMuted,
                        },
                      ]}
                    >
                      {stepNumber}
                    </Text>
                  </View>
                )}
                <Text
                  style={[
                    stepStyles.label,
                    {
                      color: active
                        ? colors.textPrimary
                        : done
                          ? colors.textSecondary
                          : colors.textMuted,
                    },
                    done && stepStyles.labelDone,
                    active && stepStyles.labelActive,
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </View>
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
    paddingTop: 4,
    paddingBottom: 14,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  stepCol: {
    flex: 1,
    gap: 7,
  },
  barTrack: {
    height: 3.5,
    borderRadius: radii.full,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepNumBadge: {
    width: 15,
    height: 15,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 9.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  label: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  labelDone: {
    fontWeight: '600',
  },
  labelActive: {
    fontWeight: '700',
  },
});
